package com.pro.pass.service;

import java.util.Locale;
import java.util.regex.Pattern;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.pro.pass.dto.AccountDTO;
import com.pro.pass.entity.Account;
import com.pro.pass.entity.Avatar;
import com.pro.pass.exception.AccountException.AccountNonEsistenteException;
import com.pro.pass.exception.AccountException.RichiestaErrataCampiNonInseritiException;
import com.pro.pass.exception.AvatarException.ImmagineNonTrovataException;
import com.pro.pass.mapper.AccountMapper;
import com.pro.pass.repository.AccountRepository;
import com.pro.pass.repository.AvatarRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class AvatarService {

    private static final Pattern COLORE_ESADECIMALE = Pattern.compile("#[0-9a-fA-F]{6}");

    private final AccountRepository accountRepository;
    private final AvatarRepository avatarRepository;
    private final AccountMapper accountMapper;
    private final ElaboratoreImmagine elaboratoreImmagine;

    /** La foto salvata (PNG) con la sua versione, usata come ETag. */
    public record Foto(byte[] png, long versione) {}

    // ---------------------- UPDATE (COLORE DELL'AVATAR) ----------------------

    @Transactional
    public AccountDTO cambiaColore(Long accountId, String colore) {
        // Il colore finisce nello stile della pagina: si accetta solo la forma #rrggbb.
        if (colore == null || !COLORE_ESADECIMALE.matcher(colore).matches()) {
            throw new RichiestaErrataCampiNonInseritiException("Il colore deve essere nel formato #rrggbb");
        }
        Account account = trovaAccount(accountId);
        account.setAvatarColore(colore.toLowerCase(Locale.ROOT));
        return accountMapper.toDTO(account);
    }

    // ---------------------- SAVE (CARICA O SOSTITUISCE LA FOTO) ----------------------

    @Transactional
    public AccountDTO salvaImmagine(Long accountId, byte[] contenuto) {
        byte[] png = elaboratoreImmagine.normalizza(contenuto);
        Account account = trovaAccount(accountId);
        avatarRepository.save(new Avatar(accountId, png));
        account.setAvatarVersione(System.currentTimeMillis());
        return accountMapper.toDTO(account);
    }

    // ---------------------- GET (LEGGE LA FOTO) ----------------------

    @Transactional(readOnly = true)
    public Foto getImmagine(Long accountId) {
        Account account = trovaAccount(accountId);
        Avatar avatar = avatarRepository.findById(accountId)
                .orElseThrow(() -> new ImmagineNonTrovataException("Nessuna immagine del profilo"));
        return new Foto(avatar.getImmagine(), account.getAvatarVersione());
    }

    // ---------------------- DELETE (RIMUOVE LA FOTO, TORNA ALL'INIZIALE) ----------------------

    @Transactional
    public AccountDTO rimuoviImmagine(Long accountId) {
        Account account = trovaAccount(accountId);
        avatarRepository.deleteById(accountId);
        account.setAvatarVersione(null);
        return accountMapper.toDTO(account);
    }

    private Account trovaAccount(Long accountId) {
        return accountRepository.findById(accountId)
                .orElseThrow(() -> new AccountNonEsistenteException("Account con ID " + accountId + " non trovato"));
    }
}
