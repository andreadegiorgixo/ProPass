package com.pro.pass.service;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.ToIntFunction;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import com.pro.pass.config.ImpostazioniApp;
import com.pro.pass.exception.AccountException.TroppiTentativiException;

import io.github.bucket4j.Bucket;
import lombok.RequiredArgsConstructor;

// Limiti contro gli abusi di un servizio aperto a tutti, per indirizzo di provenienza o destinatario.
// Contatori in memoria: il servizio gira su una sola macchina (come le sessioni).
@Service
@RequiredArgsConstructor
public class Freno {

    public enum Tipo {
        ACCESSO_IP(ImpostazioniApp.Limiti::accessiPerIp, Duration.ofMinutes(15)),
        PRELOGIN_IP(ImpostazioniApp.Limiti::preloginPerIp, Duration.ofMinutes(15)),
        RECUPERO_IP(ImpostazioniApp.Limiti::recuperiPerIp, Duration.ofMinutes(15)),
        REGISTRAZIONE_IP(ImpostazioniApp.Limiti::registrazioniPerIp, Duration.ofHours(1)),
        REINVIO_IP(ImpostazioniApp.Limiti::reinviiPerIp, Duration.ofHours(1)),
        EMAIL_DESTINATARIO(ImpostazioniApp.Limiti::emailPerDestinatario, Duration.ofHours(1)),
        RICHIESTE_IP(ImpostazioniApp.Limiti::richiestePerIp, Duration.ofMinutes(1));

        private final ToIntFunction<ImpostazioniApp.Limiti> capienza;
        private final Duration finestra;

        Tipo(ToIntFunction<ImpostazioniApp.Limiti> capienza, Duration finestra) {
            this.capienza = capienza;
            this.finestra = finestra;
        }
    }

    private static final int MAX_CONTATORI = 100_000;

    private record Chiave(Tipo tipo, String valore) {
    }

    private final ImpostazioniApp app;
    private final Map<Chiave, Bucket> contatori = new ConcurrentHashMap<>();

    /** Consuma un tentativo; false se sono finiti. */
    public boolean consenti(Tipo tipo, String valore) {
        if (contatori.size() >= MAX_CONTATORI) {
            dimenticaIPieni();
        }
        return contatore(tipo, valore).tryConsume(1);
    }

    public void richiedi(Tipo tipo, String valore) {
        if (!consenti(tipo, valore)) {
            throw new TroppiTentativiException("Troppi tentativi. Riprova più tardi.");
        }
    }

    /** Per ciò che deve contare solo se fallisce. */
    public void restituisci(Tipo tipo, String valore) {
        contatore(tipo, valore).addTokens(1);
    }

    // Un contatore tornato pieno non ricorda più nulla: si può buttare.
    @Scheduled (initialDelayString = "PT10M", fixedDelayString = "PT10M")
    public void dimenticaIPieni() {
        contatori.entrySet().removeIf(
                e -> e.getValue().getAvailableTokens() >= e.getKey().tipo().capienza.applyAsInt(app.limiti()));
    }

    private Bucket contatore(Tipo tipo, String valore) {
        int capienza = tipo.capienza.applyAsInt(app.limiti());
        return contatori.computeIfAbsent(new Chiave(tipo, valore), k -> Bucket.builder()
                .addLimit(limite -> limite.capacity(capienza).refillGreedy(capienza, tipo.finestra))
                .build());
    }

    // Con IPv6 un solo utente dispone di miliardi di indirizzi: conta la rete (/64), non il singolo.
    public static String indirizzo(String ip) {
        if (ip == null || ip.indexOf(':') < 0) {
            return String.valueOf(ip);
        }
        try {
            byte[] byte16 = InetAddress.getByName(ip).getAddress();
            if (byte16.length != 16) {
                return ip;
            }
            byte[] rete = new byte[16];
            System.arraycopy(byte16, 0, rete, 0, 8);
            return InetAddress.getByAddress(rete).getHostAddress() + "/64";
        } catch (UnknownHostException e) {
            return ip;
        }
    }
}
