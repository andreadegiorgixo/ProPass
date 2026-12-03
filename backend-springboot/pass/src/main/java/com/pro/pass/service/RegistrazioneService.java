package com.pro.pass.service;

import java.time.Instant;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.pro.pass.config.ImpostazioniApp;
import com.pro.pass.dto.AccountRequestDTO;
import com.pro.pass.dto.RegistrazioneDTO;
import com.pro.pass.entity.Account;
import com.pro.pass.exception.AccountException.RegistrazioniChiuseException;
import com.pro.pass.exception.AccountException.RichiestaErrataCampiNonInseritiException;
import com.pro.pass.repository.AccountRepository;

import lombok.RequiredArgsConstructor;

// La registrazione aperta al pubblico. Con la verifica dell'email la risposta è sempre la stessa:
// non si può usare il modulo per scoprire chi è iscritto.
@Service
@RequiredArgsConstructor
@Transactional
public class RegistrazioneService {

    /** Versione di privacy e termini in vigore: va cambiata quando cambiano i testi. */
    public static final String VERSIONE_TERMINI = "2026-12-03";

    private final AccountService accountService;
    private final AccountRepository accountRepository;
    private final VerificaEmailService verificaEmailService;
    private final ImpostazioniApp app;

    public RegistrazioneDTO registra(AccountRequestDTO richiesta) {
        if (!app.registrazioniAperte()) {
            throw new RegistrazioniChiuseException("Le registrazioni sono chiuse");
        }
        if (richiesta == null || !richiesta.isAccettaTermini()) {
            throw new RichiestaErrataCampiNonInseritiException("Per registrarti accetta i termini e l'informativa");
        }
        accountService.controllaRegistrazione(richiesta);
        String email = Indirizzo.richiedi(richiesta.getEmail());
        boolean verifica = app.email().verifica();

        Account esistente = verifica ? accountRepository.findByEmail(email) : null;
        if (esistente != null && esistente.isEmailVerificata()) {
            // Stesso lavoro di una registrazione vera, senza salvare: anche i tempi si somigliano.
            accountService.prepara(richiesta);
            verificaEmailService.avvisaGiaRegistrato(email);
            return new RegistrazioneDTO(true);
        }
        if (esistente != null) {
            // Mai confermato: vale l'ultima richiesta (il link precedente smette di funzionare).
            accountRepository.delete(esistente);
            accountRepository.flush();
        }
        Long id = accountService.createAccountDTO(richiesta).getId();
        Account account = accountRepository.findById(id).orElseThrow();
        account.accettaTermini(VERSIONE_TERMINI, Instant.now());
        if (verifica) {
            verificaEmailService.mandaVerifica(account);
        }
        return new RegistrazioneDTO(verifica);
    }
}
