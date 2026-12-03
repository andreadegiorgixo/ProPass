package com.pro.pass.service;

import java.time.Duration;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.stereotype.Service;

import com.pro.pass.exception.AccountException.TroppiTentativiException;

import io.github.bucket4j.Bucket;

// Freno ai tentativi di accesso, per email e indirizzo di provenienza. Contatori in memoria.
@Service
public class TentativiAccessoService {

    static final int TENTATIVI = 10;
    static final Duration FINESTRA = Duration.ofMinutes(15);
    private static final int MAX_CONTATORI = 10_000;

    private final Map<String, Bucket> contatori = new ConcurrentHashMap<>();

    // Va chiamato PRIMA di controllare le credenziali.
    public void registraTentativo(String email, String ip) {
        // Chi prova email a caso non deve poter riempire la memoria.
        if (contatori.size() >= MAX_CONTATORI) {
            contatori.entrySet().removeIf(e -> e.getValue().getAvailableTokens() == TENTATIVI);
        }
        Bucket bucket = contatori.computeIfAbsent(chiave(email, ip), k -> Bucket.builder()
                .addLimit(limite -> limite.capacity(TENTATIVI).refillGreedy(TENTATIVI, FINESTRA))
                .build());
        if (!bucket.tryConsume(1)) {
            throw new TroppiTentativiException("Troppi tentativi di accesso. Riprova tra qualche minuto.");
        }
    }

    public void azzera(String email, String ip) {
        contatori.remove(chiave(email, ip));
    }

    private static String chiave(String email, String ip) {
        return String.valueOf(email).strip().toLowerCase(Locale.ROOT) + "|" + ip;
    }
}
