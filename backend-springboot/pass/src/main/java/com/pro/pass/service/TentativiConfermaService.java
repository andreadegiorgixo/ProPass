package com.pro.pass.service;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.stereotype.Service;

import com.pro.pass.exception.AccountException.TroppiTentativiException;

import io.github.bucket4j.Bucket;

// Freno ai tentativi sulla conferma con la password dell'account: senza, chi trova una sessione
// aperta potrebbe provare password all'infinito. I contatori stanno in memoria (un solo server).
@Service
public class TentativiConfermaService {

    static final int TENTATIVI = 5;
    static final Duration FINESTRA = Duration.ofMinutes(15);

    private final Map<Long, Bucket> contatori = new ConcurrentHashMap<>();

    // Consuma un tentativo: va chiamato PRIMA di controllare la password.
    public void registraTentativo(Long accountId) {
        Bucket bucket = contatori.computeIfAbsent(accountId, id -> Bucket.builder()
                .addLimit(limite -> limite.capacity(TENTATIVI).refillIntervally(TENTATIVI, FINESTRA))
                .build());

        if (!bucket.tryConsume(1)) {
            throw new TroppiTentativiException("Troppi tentativi. Riprova tra qualche minuto.");
        }
    }

    // Password giusta: si riparte da capo.
    public void azzera(Long accountId) {
        contatori.remove(accountId);
    }
}
