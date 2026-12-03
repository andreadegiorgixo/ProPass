package com.pro.pass.service;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.Base64;
import java.util.Locale;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.pro.pass.dto.ChiaveVaultDTO;
import com.pro.pass.dto.CompletaRecuperoDTO;
import com.pro.pass.dto.CredenzialiDTO;
import com.pro.pass.dto.Kdf;
import com.pro.pass.dto.ParametriChiaveDTO;
import com.pro.pass.dto.RecuperoDTO;
import com.pro.pass.dto.Sigillo;
import com.pro.pass.entity.Account;
import com.pro.pass.exception.AccountException.AccountNonEsistenteException;
import com.pro.pass.exception.AccountException.CredenzialiNonValideException;
import com.pro.pass.exception.AccountException.RichiestaErrataCampiNonInseritiException;
import com.pro.pass.exception.PasswordException.ConversioneRichiestaException;
import com.pro.pass.repository.AccountRepository;

// Custodisce ciò che serve al browser per aprire il vault: parametri, chiavi avvolte e impronte.
// Di chiavi in chiaro, password principale e chiave di recupero il server non vede mai nulla.
@Service
@Transactional
public class ChiaviService {

    static final Kdf KDF_PREDEFINITO = new Kdf(64 * 1024, 3, 1);
    private static final String ERRORE_RECUPERO = "Email o chiave di recupero non corrette";

    private final AccountRepository accountRepository;
    private final PasswordEncoder passwordEncoder;
    private final byte[] segretoSaliFinti;

    public ChiaviService(AccountRepository accountRepository, PasswordEncoder passwordEncoder,
            @Value("${app.encryption.key}") String chiaveServer) {
        this.accountRepository = accountRepository;
        this.passwordEncoder = passwordEncoder;
        try {
            this.segretoSaliFinti = MessageDigest.getInstance("SHA-256")
                    .digest(("prelogin:" + chiaveServer).getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    // ---------------------- PRIMA DELL'ACCESSO ----------------------

    // Per un'email sconosciuta si risponde con un sale finto ma sempre uguale: non si capisce chi è registrato.
    @Transactional (readOnly = true)
    public ParametriChiaveDTO parametri(String email) {
        if (email == null || email.isBlank()) {
            throw new RichiestaErrataCampiNonInseritiException("Inserisci l'email");
        }
        Account account = accountRepository.findByEmail(Indirizzo.normalizza(email));
        if (account == null) {
            return new ParametriChiaveDTO(true, saleFinto(email), KDF_PREDEFINITO);
        }
        return account.isCifrato()
                ? new ParametriChiaveDTO(true, account.getKdfSale(), kdfDi(account))
                : new ParametriChiaveDTO(false, null, null);
    }

    // ---------------------- CON LA SESSIONE ----------------------

    @Transactional (readOnly = true)
    public ChiaveVaultDTO chiaveVault(Long accountId) {
        Account account = cifrato(accountId);
        return new ChiaveVaultDTO(account.getKdfSale(), kdfDi(account), Cifrati.sigillo(account.getChiaveVault()));
    }

    // Cambiare password principale riavvolge solo la chiave del vault: le voci restano come sono.
    public void cambiaPassword(Long accountId, CredenzialiDTO nuove) {
        applica(cifrato(accountId), nuove.password(), nuove.sale(), nuove.kdf(), nuove.chiaveVault());
    }

    public void cambiaRecupero(Long accountId, RecuperoDTO nuovo) {
        applicaRecupero(cifrato(accountId), nuovo.chiaveRecupero(), nuovo.chiaveVaultRecupero());
    }

    // ---------------------- RECUPERO CON LA CHIAVE ----------------------

    @Transactional (readOnly = true)
    public Account verificaRecupero(String email, String chiaveRecupero) {
        Cifrati.chiave(chiaveRecupero);
        Account account = accountRepository.findByEmail(Indirizzo.normalizza(email));
        // Un account non ancora confermato qui non esiste.
        if (account == null || !account.isCifrato() || !account.isEmailVerificata()) {
            // Stesso lavoro di un controllo vero: il tempo di risposta non rivela se l'email esiste.
            passwordEncoder.encode(chiaveRecupero);
            throw new CredenzialiNonValideException(ERRORE_RECUPERO);
        }
        if (!passwordEncoder.matches(chiaveRecupero, account.getRecuperoImpronta())) {
            throw new CredenzialiNonValideException(ERRORE_RECUPERO);
        }
        return account;
    }

    public Sigillo chiaveVaultDiRecupero(String email, String chiaveRecupero) {
        return Cifrati.sigillo(verificaRecupero(email, chiaveRecupero).getChiaveVaultRecupero());
    }

    // Nuova password principale e nuova chiave di recupero: quella appena usata non vale più.
    public Long completaRecupero(CompletaRecuperoDTO richiesta) {
        Account account = cifrato(verificaRecupero(richiesta.email(), richiesta.chiaveRecupero()).getId());
        applica(account, richiesta.password(), richiesta.sale(), richiesta.kdf(), richiesta.chiaveVault());
        applicaRecupero(account, richiesta.nuovaChiaveRecupero(), richiesta.chiaveVaultRecupero());
        return account.getId();
    }

    // ---------------------- SCRITTURA ----------------------

    public void applica(Account account, String chiaveAccesso, String sale, Kdf kdf, Sigillo chiaveVault) {
        account.setPassword(passwordEncoder.encode(Cifrati.chiave(chiaveAccesso)));
        account.setChiavi(Cifrati.sale(sale), Cifrati.kdf(kdf).memoria(), kdf.iterazioni(), kdf.parallelismo(),
                Cifrati.chiaveAvvolta(chiaveVault));
    }

    public void applicaRecupero(Account account, String chiaveRecupero, Sigillo chiaveVaultRecupero) {
        account.setRecupero(passwordEncoder.encode(Cifrati.chiave(chiaveRecupero)),
                Cifrati.chiaveAvvolta(chiaveVaultRecupero));
    }

    private Account cifrato(Long accountId) {
        Account account = accountRepository.findById(accountId)
                .orElseThrow(() -> new AccountNonEsistenteException("Account con ID " + accountId + " non trovato"));
        if (!account.isCifrato()) {
            throw new ConversioneRichiestaException("Prima va completata la conversione alla cifratura nel browser");
        }
        return account;
    }

    private static Kdf kdfDi(Account account) {
        return new Kdf(account.getKdfMemoria(), account.getKdfIterazioni(), account.getKdfParallelismo());
    }

    private String saleFinto(String email) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(segretoSaliFinti, "HmacSHA256"));
            byte[] impronta = mac.doFinal(email.strip().toLowerCase(Locale.ROOT).getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(Arrays.copyOf(impronta, Cifrati.BYTE_SALE));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
