package com.pro.pass.service;

import com.pro.pass.config.ImpostazioniApp;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.pro.pass.dto.ImportazioneDTO;
import com.pro.pass.dto.ModificaVoceDTO;
import com.pro.pass.dto.NuovaVoceDTO;
import com.pro.pass.dto.VoceDTO;
import com.pro.pass.entity.Account;
import com.pro.pass.entity.Password;
import com.pro.pass.exception.AccountException.AccountNonEsistenteException;
import com.pro.pass.exception.AccountException.RichiestaErrataCampiNonInseritiException;
import com.pro.pass.exception.PasswordException.ConversioneRichiestaException;
import com.pro.pass.exception.PasswordException.PasswordModificataAltroveException;
import com.pro.pass.exception.PasswordException.PasswordNonTrovataTramiteIdException;
import com.pro.pass.repository.AccountRepository;
import com.pro.pass.repository.PasswordRepository;

import lombok.RequiredArgsConstructor;

// Le voci del vault. Arrivano già cifrate dal browser: qui si conservano, si contano le versioni
// e si gestisce il cestino. Nome, password, link e note il server non li può leggere.
@Service
@RequiredArgsConstructor
@Transactional
public class PasswordService {

    /** Quanto una password resta nel cestino prima di essere cancellata davvero. */
    public static final Duration CONSERVAZIONE_CESTINO = Duration.ofDays(30);

    public static final int MAX_IMPORTAZIONE = 2000;

    private final PasswordRepository passwordRepository;
    private final AccountRepository accountRepository;
    private final ImpostazioniApp app;

    // ---------------------- LETTURA ----------------------

    @Transactional (readOnly = true)
    public List<VoceDTO> elenco(Long accountId) {
        cifrato(accountId);
        return passwordRepository.findByIdAccountIdAndEliminataIlIsNullOrderByIdAsc(accountId).stream()
                .map(PasswordService::toDTO)
                .toList();
    }

    @Transactional (readOnly = true)
    public List<VoceDTO> cestino(Long accountId) {
        cifrato(accountId);
        return passwordRepository.findByIdAccountIdAndEliminataIlIsNotNullOrderByEliminataIlDesc(accountId).stream()
                .map(PasswordService::toDTO)
                .toList();
    }

    // ---------------------- SCRITTURA ----------------------

    public VoceDTO crea(Long accountId, NuovaVoceDTO nuova) {
        Password creata = salvaNuova(cifrato(accountId), nuova);
        verificaSpazio(accountId);
        return toDTO(creata);
    }

    public VoceDTO modifica(Long accountId, Long id, ModificaVoceDTO modifica) {
        cifrato(accountId);
        // Con il flush subito la risposta porta già la versione nuova.
        Password password = aggiorna(accountId, id, modifica);
        passwordRepository.flush();
        verificaSpazio(accountId);
        return toDTO(password);
    }

    // Tutto in una transazione: o entra tutto o non entra niente.
    public List<VoceDTO> importa(Long accountId, ImportazioneDTO importazione) {
        Account account = cifrato(accountId);
        List<NuovaVoceDTO> nuove = importazione == null || importazione.nuove() == null ? List.of() : importazione.nuove();
        List<ModificaVoceDTO> aggiornate =
                importazione == null || importazione.aggiornate() == null ? List.of() : importazione.aggiornate();
        int totale = nuove.size() + aggiornate.size();
        if (totale == 0 || totale > MAX_IMPORTAZIONE) {
            throw new RichiestaErrataCampiNonInseritiException(
                    "Si possono importare da 1 a " + MAX_IMPORTAZIONE + " password alla volta");
        }
        List<Password> salvate = new ArrayList<>();
        for (ModificaVoceDTO modifica : aggiornate) {
            if (modifica == null || modifica.id() == null) {
                throw new RichiestaErrataCampiNonInseritiException("Voce da aggiornare non valida");
            }
            salvate.add(aggiorna(accountId, modifica.id(), modifica));
        }
        for (NuovaVoceDTO nuova : nuove) {
            salvate.add(salvaNuova(account, nuova));
        }
        passwordRepository.flush();
        verificaSpazio(accountId);
        return salvate.stream().map(PasswordService::toDTO).toList();
    }

    // ---------------------- CESTINO ----------------------

    public void sposta(Long accountId, Long id) {
        cifrato(accountId);
        attiva(accountId, id).setEliminataIl(Instant.now());
    }

    public VoceDTO ripristina(Long accountId, Long id) {
        cifrato(accountId);
        Password password = cestinata(accountId, id);
        password.setEliminataIl(null);
        passwordRepository.flush();
        return toDTO(password);
    }

    public void eliminaDefinitivamente(Long accountId, Long id) {
        cifrato(accountId);
        passwordRepository.delete(cestinata(accountId, id));
    }

    public void svuotaCestino(Long accountId) {
        cifrato(accountId);
        passwordRepository.deleteAll(
                passwordRepository.findByIdAccountIdAndEliminataIlIsNotNullOrderByEliminataIlDesc(accountId));
    }

    // All'avvio e poi una volta all'ora: ciò che è nel cestino da troppo tempo sparisce.
    @Scheduled (initialDelayString = "PT10S", fixedDelayString = "PT1H")
    public void eliminaScadute() {
        passwordRepository.deleteAll(
                passwordRepository.findByEliminataIlBefore(Instant.now().minus(CONSERVAZIONE_CESTINO)));
    }

    // ---------------------- INTERNO ----------------------

    private Password salvaNuova(Account account, NuovaVoceDTO nuova) {
        if (nuova == null) {
            throw new RichiestaErrataCampiNonInseritiException("La voce è vuota");
        }
        String uid = Cifrati.uid(nuova.uid());
        if (passwordRepository.existsByIdAccountIdAndUid(account.getId(), uid)) {
            throw new PasswordModificataAltroveException("Questa voce esiste già");
        }
        return passwordRepository.save(
                new Password(account, uid, Cifrati.compatto(nuova.dati(), Cifrati.MAX_VOCE), LocalDate.now()));
    }

    private Password aggiorna(Long accountId, Long id, ModificaVoceDTO modifica) {
        if (modifica == null || modifica.versione() == null) {
            throw new RichiestaErrataCampiNonInseritiException("Manca la versione della voce");
        }
        Password password = attiva(accountId, id);
        if (modifica.versione() != password.getVersione()) {
            throw new PasswordModificataAltroveException(
                    "Questa password è stata modificata altrove: ricarica e riprova");
        }
        password.setDati(Cifrati.compatto(modifica.dati(), Cifrati.MAX_VOCE));
        return password;
    }

    // Il servizio è aperto a tutti: un account non deve poter riempire il database.
    // L'eccezione annulla la transazione, quindi non resta nulla di ciò che sforava.
    private void verificaSpazio(Long accountId) {
        if (passwordRepository.countByIdAccountId(accountId) > app.limiti().vociPerAccount()
                || passwordRepository.caratteriCifrati(accountId) > app.limiti().caratteriPerAccount()) {
            throw new RichiestaErrataCampiNonInseritiException(
                    "Hai raggiunto lo spazio massimo del tuo account (cestino compreso)");
        }
    }

    private Account cifrato(Long accountId) {
        Account account = accountRepository.findById(accountId)
                .orElseThrow(() -> new AccountNonEsistenteException("Account con ID " + accountId + " non trovato"));
        if (!account.isCifrato()) {
            throw new ConversioneRichiestaException("Prima va completata la conversione alla cifratura nel browser");
        }
        return account;
    }

    private Password attiva(Long accountId, Long id) {
        return passwordRepository.findByIdAndIdAccountIdAndEliminataIlIsNull(id, accountId)
                .orElseThrow(() -> new PasswordNonTrovataTramiteIdException("Password non trovata con l'id: " + id));
    }

    private Password cestinata(Long accountId, Long id) {
        return passwordRepository.findByIdAndIdAccountIdAndEliminataIlIsNotNull(id, accountId)
                .orElseThrow(() -> new PasswordNonTrovataTramiteIdException("Password non trovata nel cestino: " + id));
    }

    private static VoceDTO toDTO(Password p) {
        return new VoceDTO(p.getId(), p.getUid(), Cifrati.sigillo(p.getDati()), p.getCreazionePassword(),
                p.getEliminataIl(), p.getVersione());
    }
}
