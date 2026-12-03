package com.pro.pass.service;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.pro.pass.dto.Sigillo;
import com.pro.pass.entity.Preferenza;
import com.pro.pass.exception.AccountException.AccountNonEsistenteException;
import com.pro.pass.exception.AccountException.RichiestaErrataCampiNonInseritiException;
import com.pro.pass.exception.PasswordException.ConversioneRichiestaException;
import com.pro.pass.repository.AccountRepository;
import com.pro.pass.repository.PreferenzaRepository;

import lombok.RequiredArgsConstructor;

// Impostazioni, regole di generazione ed esito del controllo violazioni: blocchi cifrati dal browser.
@Service
@RequiredArgsConstructor
@Transactional
public class PreferenzaService {

    static final Set<String> TIPI = Set.of("impostazioni", "regole", "violazioni");

    private final PreferenzaRepository preferenzaRepository;
    private final AccountRepository accountRepository;

    @Transactional (readOnly = true)
    public Map<String, Sigillo> leggi(Long accountId) {
        richiediCifrato(accountId);
        Map<String, Sigillo> tutte = new LinkedHashMap<>();
        for (Preferenza preferenza : preferenzaRepository.findByAccountId(accountId)) {
            tutte.put(preferenza.getTipo(), Cifrati.sigillo(preferenza.getValore()));
        }
        return tutte;
    }

    public void salva(Long accountId, String tipo, Sigillo valore) {
        richiediCifrato(accountId);
        scrivi(accountId, tipo, valore);
    }

    void scrivi(Long accountId, String tipo, Sigillo valore) {
        if (!TIPI.contains(tipo)) {
            throw new RichiestaErrataCampiNonInseritiException("Preferenza non valida");
        }
        String compatto = Cifrati.compatto(valore, Cifrati.MAX_PREFERENZA);
        preferenzaRepository.findByAccountIdAndTipo(accountId, tipo).ifPresentOrElse(
                esistente -> esistente.setValore(compatto),
                () -> preferenzaRepository.save(new Preferenza(accountId, tipo, compatto)));
    }

    private void richiediCifrato(Long accountId) {
        boolean cifrato = accountRepository.findById(accountId)
                .orElseThrow(() -> new AccountNonEsistenteException("Account con ID " + accountId + " non trovato"))
                .isCifrato();
        if (!cifrato) {
            throw new ConversioneRichiestaException("Prima va completata la conversione alla cifratura nel browser");
        }
    }
}
