package com.pro.pass.service;

import org.springframework.stereotype.Service;

import com.pro.pass.repository.AccountRepository;

import lombok.RequiredArgsConstructor;

// Le modifiche che contano arrivano anche per email: chi non le ha fatte se ne accorge subito.
@Service
@RequiredArgsConstructor
public class AvvisiService {

    private final AccountRepository accountRepository;
    private final Postino postino;

    public void avvisa(Long accountId, String fatto) {
        accountRepository.findById(accountId).ifPresent(account -> postino.spedisci(account.getEmail(),
                "Avviso di sicurezza: " + fatto, """
                        Sul tuo account ProPass: %s.

                        Se sei stato tu, non devi fare nulla. Altrimenti accedi subito, cambia la password
                        principale e chiudi le altre sessioni.
                        """.formatted(fatto)));
    }
}
