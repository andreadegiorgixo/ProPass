package com.pro.pass.service;

import java.time.LocalDate;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.pro.pass.config.ImpostazioniApp;
import com.pro.pass.dto.AccountDTO;
import com.pro.pass.dto.AccountRequestDTO;
import com.pro.pass.entity.Account;
import com.pro.pass.exception.AccountException.AccountNonEsistenteException;
import com.pro.pass.exception.AccountException.CredenzialiNonValideException;
import com.pro.pass.exception.AccountException.EmailGiaEsistenteException;
import com.pro.pass.exception.AccountException.PasswordAccountErrataException;
import com.pro.pass.exception.AccountException.RichiestaErrataCampiNonInseritiException;
import com.pro.pass.mapper.AccountMapper;
import com.pro.pass.repository.AccountRepository;
import com.pro.pass.repository.AvatarRepository;
import com.pro.pass.repository.PasswordRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class AccountService {


    private final AccountRepository accountRepository;
    private final PasswordRepository passwordRepository;
    private final AvatarRepository avatarRepository;
    private final AccountMapper accountMapper;
    private final PasswordEncoder passwordEncoder;
    private final ChiaviService chiaviService;
    private final ImpostazioniApp app;

    private static final int MAX_USERNAME = 50;

    // ---------------------- SAVE (SALVA IL SINGOLO ACCOUNT) ----------------------

    public AccountDTO createAccountDTO (AccountRequestDTO accountRequestDTO) {
        controllaRegistrazione(accountRequestDTO);
        String email = Indirizzo.richiedi(accountRequestDTO.getEmail());

        if (accountRepository.existsByEmail(email)) {
            throw new EmailGiaEsistenteException("Email " + email + " già in uso");
        }

        Account accountDaSalvare = prepara(accountRequestDTO);
        accountDaSalvare.setEmail(email);
        accountDaSalvare.setUsername(accountRequestDTO.getUsername().strip());
        accountDaSalvare.setCreazioneAccount(LocalDate.now());
        // Con la verifica attiva l'account vale solo dopo il link spedito per email.
        accountDaSalvare.setEmailVerificata(!app.email().verifica());

        Account accountSalvato = accountRepository.save(accountDaSalvare);
        return accountMapper.toDTO(accountSalvato);
    }

    public void controllaRegistrazione (AccountRequestDTO accountRequestDTO) {
        if (accountRequestDTO == null) {
            throw new RichiestaErrataCampiNonInseritiException("AccountDTO non può essere nullo");
        }

        controllaUsername(accountRequestDTO.getUsername());

        if (accountRequestDTO.getPassword() == null || accountRequestDTO.getPassword().isEmpty()) {
            throw new RichiestaErrataCampiNonInseritiException("Password non può essere nulla o vuota");
        }

        Indirizzo.richiedi(accountRequestDTO.getEmail());
    }

    /** L'account con chiavi e impronte controllate e calcolate, non ancora salvato. */
    public Account prepara (AccountRequestDTO accountRequestDTO) {
        Account account = accountMapper.toEntity(accountRequestDTO);
        chiaviService.applica(account, accountRequestDTO.getPassword(), accountRequestDTO.getSale(),
                accountRequestDTO.getKdf(), accountRequestDTO.getChiaveVault());
        chiaviService.applicaRecupero(account, accountRequestDTO.getChiaveRecupero(),
                accountRequestDTO.getChiaveVaultRecupero());
        return account;
    }

    private static void controllaUsername (String username) {
        if (username == null || username.isBlank()) {
            throw new RichiestaErrataCampiNonInseritiException("Username non può essere nullo o vuoto");
        }
        if (username.strip().length() > MAX_USERNAME) {
            throw new RichiestaErrataCampiNonInseritiException(
                    "Lo username può avere al massimo " + MAX_USERNAME + " caratteri");
        }
    }

    // ---------------------- GET (OTTENERE IL SINGOLO ACCOUNT) ----------------------

    public AccountDTO getAccountDTOById (Long id) {
        Account account = accountRepository.findById(id)
                .orElseThrow(() -> new AccountNonEsistenteException("Account con ID " + id + " non trovato"));
        return accountMapper.toDTO(account);
    }

    // ---------------------- DELETE (ELIMINARE IL SINGOLO ACCOUNT) ----------------------

    // Prima password e foto dell'account (chiavi esterne), poi l'account: nella stessa transazione.
    @Transactional
    public void deleteAccountById (Long id) {
        Account account = accountRepository.findById(id)
                .orElseThrow(() -> new AccountNonEsistenteException("Account con ID " + id + " non trovato"));
        passwordRepository.deleteByIdAccountId(id);
        avatarRepository.deleteById(id);
        // Preferenze, codici di riserva, link e registro attività li cancella il database (a cascata).
        accountRepository.delete(account);
    }

    // ---------------------- UPDATE (AGGIORNARE IL SINGOLO ACCOUNT) ----------------------

    public AccountDTO updateAccountDTO (Long id, AccountRequestDTO accountRequestDTO) {
        if (accountRequestDTO == null) {
            throw new RichiestaErrataCampiNonInseritiException("AccountDTO non può essere nullo");
        }

        Account accountEsistente = accountRepository.findById(id)
                .orElseThrow(() -> new AccountNonEsistenteException("Account con ID " + id + " non trovato"));

        if (accountRequestDTO.getUsername() != null && !accountRequestDTO.getUsername().isEmpty()) {
            controllaUsername(accountRequestDTO.getUsername());
            accountEsistente.setUsername(accountRequestDTO.getUsername().strip());
        }

        // La password si cambia solo insieme alla chiave del vault (PUT /account/me/credenziali).
        if (accountRequestDTO.getPassword() != null && !accountRequestDTO.getPassword().isEmpty()) {
            throw new RichiestaErrataCampiNonInseritiException("La password non si cambia da qui");
        }

        // Con la verifica attiva l'email cambia solo dopo il link spedito al nuovo indirizzo.
        String nuova = Indirizzo.normalizza(accountRequestDTO.getEmail());
        if (!app.email().verifica() && !nuova.isEmpty() && !nuova.equals(accountEsistente.getEmail())) {
            Indirizzo.richiedi(nuova);
            if (accountRepository.existsByEmail(nuova)) {
                throw new EmailGiaEsistenteException("Email " + nuova + " già in uso");
            }
            accountEsistente.setEmail(nuova);
        }

        Account accountAggiornato = accountRepository.save(accountEsistente);
        return accountMapper.toDTO(accountAggiornato);
    }

    // ---------------------- QUALE ACCOUNT HA QUESTA EMAIL (PER IL REGISTRO DEGLI ACCESSI FALLITI) ----------------------

    public Long idPerEmail (String email) {
        Account account = accountRepository.findByEmail(Indirizzo.normalizza(email));
        return account == null ? null : account.getId();
    }

    // true se la richiesta cambia l'email con cui si accede.
    public boolean cambiaEmail (Long id, AccountRequestDTO richiesta) {
        String nuova = richiesta == null ? "" : Indirizzo.normalizza(richiesta.getEmail());
        return !nuova.isEmpty() && !nuova.equals(getAccountDTOById(id).getEmail());
    }

    public boolean accountExistsByEmail (String email) {
        return accountRepository.existsByEmail(Indirizzo.normalizza(email));
    }

    // ---------------------- LOGIN (VERIFICA LE CREDENZIALI) ----------------------

    public AccountDTO autentica (String email, String password) {
        if (email == null || email.isEmpty() || password == null || password.isEmpty()) {
            throw new RichiestaErrataCampiNonInseritiException("Email e password non possono essere nulle o vuote");
        }

        Account account = accountRepository.findByEmail(Indirizzo.normalizza(email));

        if (account == null) {
            // Stesso lavoro (Argon2 è lento di proposito) che faremmo con un account vero:
            // così il tempo di risposta non rivela se l'email è registrata.
            passwordEncoder.encode(password);
            throw new CredenzialiNonValideException("Email o password non corretti");
        }

        if (!passwordEncoder.matches(password, account.getPassword())) {
            throw new CredenzialiNonValideException("Email o password non corretti");
        }

        return accountMapper.toDTO(account);
    }

    // ---------------------- CONFERMA (RICHIEDE DI NUOVO LA PASSWORD PRIMA DI UN'AZIONE DELICATA) ----------------------

    public void verificaPassword (Long id, String password) {
        if (password == null || password.isEmpty()) {
            throw new RichiestaErrataCampiNonInseritiException("Inserisci la password dell'account");
        }

        Account account = accountRepository.findById(id)
                .orElseThrow(() -> new AccountNonEsistenteException("Account con ID " + id + " non trovato"));

        if (!passwordEncoder.matches(password, account.getPassword())) {
            throw new PasswordAccountErrataException("Password dell'account non corretta");
        }
    }
}
