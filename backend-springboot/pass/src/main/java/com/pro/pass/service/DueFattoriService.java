package com.pro.pass.service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.OptionalLong;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.pro.pass.dto.CodiciRiservaDTO;
import com.pro.pass.dto.PreparazioneTotpDTO;
import com.pro.pass.dto.StatoSicurezzaDTO;
import com.pro.pass.entity.Account;
import com.pro.pass.entity.CodiceRiserva;
import com.pro.pass.exception.AccountException.AccountNonEsistenteException;
import com.pro.pass.exception.AccountException.RichiestaErrataCampiNonInseritiException;
import com.pro.pass.repository.AccountRepository;
import com.pro.pass.repository.CodiceRiservaRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional
public class DueFattoriService {

    private static final int CODICI = 10;
    private static final int LUNGHEZZA_CODICE = 10;
    // Senza 0/O e 1/I: i codici si ricopiano a mano.
    private static final String ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private final AccountRepository accountRepository;
    private final CodiceRiservaRepository codiceRiservaRepository;
    private final CifraturaService cifraturaService;
    private final SecureRandom random = new SecureRandom();

    /** Come è stato superato il secondo passaggio. */
    public enum Esito { NON_VALIDO, TOTP, CODICE_RISERVA }

    @Transactional (readOnly = true)
    public boolean attiva(Long accountId) {
        return account(accountId).isTotpAttivo();
    }

    @Transactional (readOnly = true)
    public StatoSicurezzaDTO stato(Long accountId) {
        return new StatoSicurezzaDTO(account(accountId).isTotpAttivo(),
                codiceRiservaRepository.countByAccountId(accountId));
    }

    // Genera un segreto nuovo: diventa effettivo solo quando l'utente dimostra di averlo nell'app.
    public PreparazioneTotpDTO prepara(Long accountId) {
        Account account = account(accountId);
        if (account.isTotpAttivo()) {
            throw new RichiestaErrataCampiNonInseritiException("La verifica in due passaggi è già attiva");
        }
        String segreto = Totp.base32(Totp.nuovoSegreto(random));
        account.setTotpSegreto(cifraturaService.cifra(segreto));
        String etichetta = URLEncoder.encode(account.getEmail(), StandardCharsets.UTF_8).replace("+", "%20");
        return new PreparazioneTotpDTO(segreto,
                "otpauth://totp/ProPass:" + etichetta + "?secret=" + segreto + "&issuer=ProPass");
    }

    public CodiciRiservaDTO conferma(Long accountId, String codice) {
        Account account = account(accountId);
        if (account.isTotpAttivo() || account.getTotpSegreto() == null) {
            throw new RichiestaErrataCampiNonInseritiException("Prima avvia l'attivazione");
        }
        OptionalLong passo = passo(account, normalizza(codice));
        if (passo.isEmpty()) {
            throw new RichiestaErrataCampiNonInseritiException("Il codice non è corretto");
        }
        account.setTotpAttivo(true);
        account.setTotpUltimoPasso(passo.getAsLong());

        codiceRiservaRepository.cancellaTutti(accountId);
        List<String> codici = new ArrayList<>();
        for (int i = 0; i < CODICI; i++) {
            StringBuilder nuovo = new StringBuilder();
            for (int c = 0; c < LUNGHEZZA_CODICE; c++) {
                nuovo.append(ALFABETO.charAt(random.nextInt(ALFABETO.length())));
            }
            codiceRiservaRepository.save(new CodiceRiserva(accountId, impronta(nuovo.toString())));
            codici.add(nuovo.substring(0, 5) + "-" + nuovo.substring(5));
        }
        return new CodiciRiservaDTO(codici);
    }

    // Accetta un codice dell'app, mai due volte lo stesso, oppure un codice di riserva che poi si consuma.
    public Esito verifica(Long accountId, String codice) {
        Account account = account(accountId);
        if (!account.isTotpAttivo()) {
            return Esito.NON_VALIDO;
        }
        String ricevuto = normalizza(codice);
        if (ricevuto.matches("\\d{6}")) {
            OptionalLong passo = passo(account, ricevuto);
            if (passo.isPresent() && accountRepository.avanzaPassoTotp(accountId, passo.getAsLong()) == 1) {
                return Esito.TOTP;
            }
            return Esito.NON_VALIDO;
        }
        return codiceRiservaRepository.consuma(accountId, impronta(ricevuto)) == 1
                ? Esito.CODICE_RISERVA
                : Esito.NON_VALIDO;
    }

    public void disattiva(Long accountId) {
        Account account = account(accountId);
        account.setTotpAttivo(false);
        account.setTotpSegreto(null);
        account.setTotpUltimoPasso(null);
        codiceRiservaRepository.cancellaTutti(accountId);
    }

    private OptionalLong passo(Account account, String codice) {
        byte[] segreto = Totp.daBase32(cifraturaService.decifra(account.getTotpSegreto()));
        return Totp.passoValido(segreto, codice, Instant.now().getEpochSecond());
    }

    private Account account(Long accountId) {
        return accountRepository.findById(accountId)
                .orElseThrow(() -> new AccountNonEsistenteException("Account con ID " + accountId + " non trovato"));
    }

    private static String normalizza(String codice) {
        return codice == null ? "" : codice.replaceAll("[\\s-]", "").toUpperCase(Locale.ROOT);
    }

    // I codici sono casuali e lunghi: un'impronta SHA-256 basta, non sono parole indovinabili.
    private static String impronta(String codice) {
        try {
            return HexFormat.of()
                    .formatHex(MessageDigest.getInstance("SHA-256").digest(codice.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
