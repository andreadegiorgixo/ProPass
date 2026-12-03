package com.pro.pass.service;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.pro.pass.dto.ConversioneDTO;
import com.pro.pass.dto.DatiDaConvertireDTO;
import com.pro.pass.dto.PrecedenteDTO;
import com.pro.pass.dto.VoceChiaraDTO;
import com.pro.pass.dto.VoceConvertitaDTO;
import com.pro.pass.entity.Account;
import com.pro.pass.entity.Password;
import com.pro.pass.entity.Preferenza;
import com.pro.pass.exception.AccountException.AccountNonEsistenteException;
import com.pro.pass.exception.AccountException.RichiestaErrataCampiNonInseritiException;
import com.pro.pass.exception.PasswordException.ConversioneRichiestaException;
import com.pro.pass.exception.PasswordException.PasswordModificataAltroveException;
import com.pro.pass.repository.AccountRepository;
import com.pro.pass.repository.PasswordRepository;
import com.pro.pass.repository.PreferenzaRepository;

import lombok.RequiredArgsConstructor;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

// Porta un account nato prima della cifratura nel browser al nuovo formato. È l'ultima volta che il
// server legge quei dati: dopo, i campi in chiaro e la cronologia cifrata dal server non esistono più.
@Service
@RequiredArgsConstructor
@Transactional
public class ConversioneService {

    private final AccountRepository accountRepository;
    private final PasswordRepository passwordRepository;
    private final PreferenzaRepository preferenzaRepository;
    private final PreferenzaService preferenzaService;
    private final ChiaviService chiaviService;
    private final CifraturaService cifraturaService;
    private final JsonMapper jsonMapper;

    @Transactional (readOnly = true)
    public DatiDaConvertireDTO dati(Long accountId) {
        daConvertire(accountId);
        List<VoceChiaraDTO> voci = passwordRepository.findByIdAccountIdOrderByIdAsc(accountId).stream()
                .map(this::inChiaro)
                .toList();
        Map<String, Object> preferenze = new LinkedHashMap<>();
        for (Preferenza preferenza : preferenzaRepository.findByAccountId(accountId)) {
            preferenze.put(preferenza.getTipo(),
                    jsonMapper.readValue(preferenza.getValore(), new TypeReference<Map<String, Object>>() {
                    }));
        }
        return new DatiDaConvertireDTO(voci, preferenze);
    }

    // Tutto in una transazione: se manca anche una sola voce non cambia niente.
    public void converti(Long accountId, ConversioneDTO richiesta) {
        Account account = daConvertire(accountId);
        Map<Long, Password> esistenti = passwordRepository.findByIdAccountIdOrderByIdAsc(accountId).stream()
                .collect(Collectors.toMap(Password::getId, Function.identity()));

        List<VoceConvertitaDTO> voci = richiesta.voci() == null ? List.of() : richiesta.voci();
        Set<Long> viste = new HashSet<>();
        Set<String> uid = new HashSet<>();
        for (VoceConvertitaDTO voce : voci) {
            Password password = voce == null ? null : esistenti.get(voce.id());
            if (password == null || !viste.add(voce.id()) || !uid.add(voce.uid())) {
                throw cambiate();
            }
            if (password.getVersione() != voce.versione()) {
                throw cambiate();
            }
            password.convertita(Cifrati.uid(voce.uid()), Cifrati.compatto(voce.dati(), Cifrati.MAX_VOCE));
        }
        if (viste.size() != esistenti.size()) {
            throw cambiate();
        }

        // Le preferenze in chiaro (domini compresi) lasciano il posto a quelle cifrate.
        preferenzaRepository.deleteAll(new ArrayList<>(preferenzaRepository.findByAccountId(accountId)));
        preferenzaRepository.flush();
        if (richiesta.preferenze() != null) {
            richiesta.preferenze().forEach((tipo, valore) -> preferenzaService.scrivi(accountId, tipo, valore));
        }

        chiaviService.applica(account, richiesta.password(), richiesta.sale(), richiesta.kdf(), richiesta.chiaveVault());
        chiaviService.applicaRecupero(account, richiesta.chiaveRecupero(), richiesta.chiaveVaultRecupero());
    }

    private VoceChiaraDTO inChiaro(Password p) {
        if (p.getPassword() == null) {
            throw new RichiestaErrataCampiNonInseritiException("La voce " + p.getId() + " non ha dati da convertire");
        }
        List<PrecedenteDTO> storico = p.getStorico().stream()
                .map(s -> new PrecedenteDTO(cifraturaService.decifra(s.getPassword()), s.getSostituitaIl()))
                .toList();
        return new VoceChiaraDTO(p.getId(), p.getVersione(), p.getNomePassword(),
                cifraturaService.decifra(p.getPassword()), p.getLink(), p.getUsername(), p.getNote(),
                p.getCreazionePassword(), p.getEliminataIl(), p.isPreferita(), p.getCartella(),
                List.copyOf(p.getEtichette()), p.isDueFattori(), p.getPasswordCambiataIl(), storico);
    }

    private Account daConvertire(Long accountId) {
        Account account = accountRepository.findById(accountId)
                .orElseThrow(() -> new AccountNonEsistenteException("Account con ID " + accountId + " non trovato"));
        if (account.isCifrato()) {
            throw new ConversioneRichiestaException("Questo account è già convertito");
        }
        return account;
    }

    private static PasswordModificataAltroveException cambiate() {
        return new PasswordModificataAltroveException("Le password sono cambiate durante la conversione: ricomincia");
    }
}
