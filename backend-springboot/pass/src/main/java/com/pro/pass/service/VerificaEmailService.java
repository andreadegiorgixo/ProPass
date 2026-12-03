package com.pro.pass.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.pro.pass.config.ImpostazioniApp;
import com.pro.pass.entity.Account;
import com.pro.pass.entity.TipoToken;
import com.pro.pass.entity.TokenEmail;
import com.pro.pass.exception.AccountException.AccountNonEsistenteException;
import com.pro.pass.exception.AccountException.EmailDaVerificareException;
import com.pro.pass.exception.AccountException.EmailGiaEsistenteException;
import com.pro.pass.exception.AccountException.RichiestaErrataCampiNonInseritiException;
import com.pro.pass.repository.AccountRepository;
import com.pro.pass.repository.TokenEmailRepository;

import lombok.RequiredArgsConstructor;

// Conferma degli indirizzi email. Il link da solo non basta mai: per un account nuovo serve anche la
// password principale (si conferma facendo l'accesso), per un cambio di email la sessione aperta.
// Così chi registra l'email di un altro non può farsela confermare dal proprietario per sbaglio.
@Service
@RequiredArgsConstructor
@Transactional
public class VerificaEmailService {

    static final Duration VALIDITA = Duration.ofHours(24);

    private final AccountRepository accountRepository;
    private final TokenEmailRepository tokenRepository;
    private final Postino postino;
    private final Freno freno;
    private final ImpostazioniApp app;
    private final SecureRandom caso = new SecureRandom();

    // ---------------------- ACCOUNT NUOVI ----------------------

    public void mandaVerifica(Account account) {
        String token = nuovoToken(account.getId(), TipoToken.VERIFICA, null);
        scrivi(account.getEmail(), "Conferma il tuo indirizzo email", """
                Per attivare il tuo account ProPass apri questo link e inserisci la password principale:

                %s/verifica#t=%s

                Il link vale 24 ore. Se non hai creato tu l'account, ignora questo messaggio: senza la
                conferma non viene attivato e viene cancellato.
                """.formatted(app.url(), token));
    }

    // Chi prova a registrare un'email già usata riceve la stessa risposta di tutti: la verità
    // la scopre solo chi legge quella casella.
    public void avvisaGiaRegistrato(String email) {
        scrivi(email, "Hai già un account", """
                Qualcuno ha provato a creare un account ProPass con questo indirizzo, che ne ha già uno.

                Se sei stato tu, accedi da %s/login (se non ricordi la password usa la chiave di recupero).
                Altrimenti non devi fare nulla.
                """.formatted(app.url()));
    }

    /** Va chiamata dopo aver controllato la password: senza link valido l'account non entra. */
    public void confermaAccesso(Long accountId, String token) {
        Account account = account(accountId);
        if (!app.email().verifica() || account.isEmailVerificata()) {
            return;
        }
        if (token == null || token.isBlank()) {
            throw new EmailDaVerificareException("Prima conferma il tuo indirizzo email con il link che ti abbiamo spedito");
        }
        if (valido(accountId, TipoToken.VERIFICA, token) == null) {
            throw new EmailDaVerificareException("Il link di conferma non è valido o è scaduto: richiedine uno nuovo");
        }
        account.setEmailVerificata(true);
        tokenRepository.cancella(accountId, TipoToken.VERIFICA);
    }

    // Non dice mai se l'indirizzo esiste.
    public void reinvia(String email) {
        Account account = accountRepository.findByEmail(Indirizzo.normalizza(email));
        if (app.email().verifica() && account != null && !account.isEmailVerificata()) {
            mandaVerifica(account);
        }
    }

    // ---------------------- CAMBIO DI EMAIL ----------------------

    public void richiediCambio(Long accountId, String nuovaEmail) {
        Account account = account(accountId);
        if (accountRepository.existsByEmail(nuovaEmail)) {
            // Stessa risposta di sempre: l'avviso arriva a chi legge quella casella.
            avvisaGiaRegistrato(nuovaEmail);
            tokenRepository.cancella(accountId, TipoToken.CAMBIO_EMAIL);
        } else {
            String token = nuovoToken(accountId, TipoToken.CAMBIO_EMAIL, nuovaEmail);
            scrivi(nuovaEmail, "Conferma il nuovo indirizzo email", """
                    Per usare questo indirizzo con ProPass, accedi al tuo account e apri questo link:

                    %s/conferma-email#t=%s

                    Il link vale 24 ore. Se non ne sai nulla, ignora questo messaggio.
                    """.formatted(app.url(), token));
        }
        postino.spedisci(account.getEmail(), "Richiesto il cambio di email", """
                Dal tuo account ProPass è stato chiesto di cambiare l'indirizzo email.

                Se non sei stato tu, accedi subito, cambia la password principale e chiudi le altre sessioni.
                """);
    }

    @Transactional (readOnly = true)
    public String emailInAttesa(Long accountId) {
        return tokenRepository.findByAccountIdAndTipo(accountId, TipoToken.CAMBIO_EMAIL)
                .filter(t -> t.getScadeIl().isAfter(Instant.now()))
                .map(TokenEmail::getNuovaEmail)
                .orElse(null);
    }

    public void confermaCambio(Long accountId, String token) {
        TokenEmail richiesta = valido(accountId, TipoToken.CAMBIO_EMAIL, token);
        if (richiesta == null) {
            throw new RichiestaErrataCampiNonInseritiException(
                    "Il link non è valido, è scaduto o riguarda un altro account");
        }
        Account account = account(accountId);
        if (accountRepository.existsByEmail(richiesta.getNuovaEmail())) {
            throw new EmailGiaEsistenteException("Questo indirizzo non è più disponibile");
        }
        String vecchia = account.getEmail();
        account.setEmail(richiesta.getNuovaEmail());
        account.setEmailVerificata(true);
        tokenRepository.cancella(accountId, TipoToken.CAMBIO_EMAIL);
        postino.spedisci(vecchia, "L'email del tuo account è cambiata", """
                L'indirizzo email del tuo account ProPass è stato cambiato: da ora si accede con quello nuovo.

                Se non sei stato tu, usa la chiave di recupero con il nuovo indirizzo o contatta il gestore.
                """);
    }

    // ---------------------- PULIZIA ----------------------

    // Gli account mai confermati non restano: occuperebbero l'email di qualcun altro.
    @Scheduled (initialDelayString = "PT1M", fixedDelayString = "PT1H")
    public void pulisci() {
        tokenRepository.cancellaScaduti(Instant.now());
        if (app.email().verifica()) {
            accountRepository.cancellaMaiConfermati();
        }
    }

    // ---------------------- INTERNO ----------------------

    // Una sola richiesta aperta per tipo: quella nuova annulla la precedente.
    private String nuovoToken(Long accountId, TipoToken tipo, String nuovaEmail) {
        byte[] byte32 = new byte[32];
        caso.nextBytes(byte32);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(byte32);
        tokenRepository.cancella(accountId, tipo);
        tokenRepository.save(new TokenEmail(accountId, tipo, impronta(token), nuovaEmail, Instant.now().plus(VALIDITA)));
        return token;
    }

    private TokenEmail valido(Long accountId, TipoToken tipo, String token) {
        if (token == null) {
            return null;
        }
        return tokenRepository.findByAccountIdAndTipo(accountId, tipo)
                .filter(t -> t.getScadeIl().isAfter(Instant.now()))
                .filter(t -> MessageDigest.isEqual(t.getImpronta().getBytes(StandardCharsets.US_ASCII),
                        impronta(token).getBytes(StandardCharsets.US_ASCII)))
                .orElse(null);
    }

    // Nessuno può usare ProPass per tempestare di messaggi una casella.
    private void scrivi(String destinatario, String oggetto, String testo) {
        if (freno.consenti(Freno.Tipo.EMAIL_DESTINATARIO, destinatario)) {
            postino.spedisci(destinatario, oggetto, testo);
        }
    }

    private Account account(Long accountId) {
        return accountRepository.findById(accountId)
                .orElseThrow(() -> new AccountNonEsistenteException("Account non trovato"));
    }

    private static String impronta(String token) {
        try {
            return HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
