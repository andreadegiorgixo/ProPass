package com.pro.pass.service;

import com.pro.pass.config.ImpostazioniApp;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.stereotype.Component;

import com.pro.pass.dto.SessioneDTO;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import jakarta.servlet.http.HttpSessionEvent;
import jakarta.servlet.http.HttpSessionListener;

// Elenco delle sessioni aperte, per mostrarle e chiuderle da un altro dispositivo.
// Sta in memoria come le sessioni stesse (un solo server): al riavvio spariscono entrambi.
@Component
public class SessioneRegistro implements HttpSessionListener {

    private static final String ATTRIBUTO = "propass.sessione";
    private static final String BLOCCATA = "propass.bloccata";

    private static final class Voce {
        private final Long accountId;
        private final HttpSession sessione;
        private final Instant creata = Instant.now();
        private final String browser;
        private final String ip;
        private volatile Instant ultimoUso = creata;

        private Voce(Long accountId, HttpSession sessione, String browser, String ip) {
            this.accountId = accountId;
            this.sessione = sessione;
            this.browser = browser;
            this.ip = ip;
        }
    }

    private final Map<String, Voce> voci = new ConcurrentHashMap<>();
    private final ImpostazioniApp app;

    public SessioneRegistro(ImpostazioniApp app) {
        this.app = app;
    }

    public void registra(Long accountId, HttpServletRequest richiesta) {
        HttpSession sessione = richiesta.getSession();
        dimentica(sessione);
        sblocca(sessione);
        String id = UUID.randomUUID().toString();
        sessione.setAttribute(ATTRIBUTO, id);
        voci.put(id, new Voce(accountId, sessione, Provenienza.browser(richiesta), Provenienza.ip(richiesta)));
        chiudiInEccesso(accountId);
    }

    // Oltre il massimo si chiudono quelle ferme da più tempo.
    private void chiudiInEccesso(Long accountId) {
        voci.entrySet().stream()
                .filter(e -> e.getValue().accountId.equals(accountId))
                .sorted(Comparator.comparing((Map.Entry<String, Voce> e) -> e.getValue().ultimoUso).reversed())
                .skip(app.limiti().sessioniPerAccount())
                .toList()
                .forEach(e -> chiudi(e.getKey(), e.getValue()));
    }

    // ---------------------- BLOCCO ----------------------

    // Una sessione bloccata resta aperta ma non legge e non modifica nulla finché non si ridà la password.
    public void blocca(HttpSession sessione) {
        sessione.setAttribute(BLOCCATA, Boolean.TRUE);
    }

    public void sblocca(HttpSession sessione) {
        sessione.removeAttribute(BLOCCATA);
    }

    public boolean bloccata(HttpSession sessione) {
        return Boolean.TRUE.equals(sessione.getAttribute(BLOCCATA));
    }

    // ---------------------- ELENCO ----------------------

    // false se la sessione era registrata ma non è più in elenco (per esempio dopo un riavvio che
    // l'ha salvata su disco): non si potrebbe né vedere né chiudere, quindi non deve valere.
    public boolean tocca(HttpSession sessione) {
        String id = idDi(sessione);
        if (id.isEmpty()) {
            return true;
        }
        Voce voce = voci.get(id);
        if (voce == null) {
            return false;
        }
        // Anche una sessione sempre in uso, a un certo punto, deve rifare l'accesso.
        if (voce.creata.plus(app.limiti().durataSessione()).isBefore(Instant.now())) {
            return false;
        }
        voce.ultimoUso = Instant.now();
        return true;
    }

    public List<SessioneDTO> elenco(Long accountId, HttpSession corrente) {
        String qui = idDi(corrente);
        return voci.entrySet().stream()
                .filter(e -> e.getValue().accountId.equals(accountId))
                .map(e -> new SessioneDTO(e.getKey(), e.getValue().creata, e.getValue().ultimoUso,
                        e.getValue().browser, e.getValue().ip, e.getKey().equals(qui)))
                .sorted(Comparator.comparing(SessioneDTO::corrente).thenComparing(SessioneDTO::ultimoUso).reversed())
                .toList();
    }

    /** Chiude una sessione dell'account. false se non esiste o non è sua. */
    public boolean revoca(Long accountId, String id) {
        Voce voce = voci.get(id);
        if (voce == null || !voce.accountId.equals(accountId)) {
            return false;
        }
        chiudi(id, voce);
        return true;
    }

    /** Chiude tutte le sessioni dell'account tranne quella indicata (null = tutte). */
    public void revocaAltre(Long accountId, HttpSession tranne) {
        String salva = idDi(tranne);
        voci.forEach((id, voce) -> {
            if (voce.accountId.equals(accountId) && !id.equals(salva)) {
                chiudi(id, voce);
            }
        });
    }

    @Override
    public void sessionDestroyed(HttpSessionEvent evento) {
        dimentica(evento.getSession());
    }

    private void chiudi(String id, Voce voce) {
        try {
            voce.sessione.invalidate();
        } catch (IllegalStateException giaChiusa) {
            // Era scaduta: l'obiettivo è raggiunto comunque.
        }
        voci.remove(id);
    }

    private void dimentica(HttpSession sessione) {
        String id = idDi(sessione);
        if (!id.isEmpty()) {
            voci.remove(id);
        }
    }

    private static String idDi(HttpSession sessione) {
        if (sessione == null) {
            return "";
        }
        try {
            return sessione.getAttribute(ATTRIBUTO) instanceof String id ? id : "";
        } catch (IllegalStateException invalidata) {
            return "";
        }
    }
}
