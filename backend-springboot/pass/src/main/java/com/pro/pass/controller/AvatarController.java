package com.pro.pass.controller;

import java.io.IOException;

import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.pro.pass.dto.AccountDTO;
import com.pro.pass.dto.AvatarColoreDTO;
import com.pro.pass.service.AvatarService;

import lombok.RequiredArgsConstructor;

// Solo il proprio avatar: l'id dell'account arriva dalla sessione, mai dall'URL.
@RestController
@RequestMapping ("/account/me/avatar")
@RequiredArgsConstructor
public class AvatarController {

    private final AvatarService avatarService;

    // ---------------------- UPDATE (COLORE) ----------------------

    @PutMapping ("/colore")
    public AccountDTO cambiaColore(@AuthenticationPrincipal Long accountId, @RequestBody AvatarColoreDTO richiesta) {
        return avatarService.cambiaColore(accountId, richiesta.getColore());
    }

    // ---------------------- SAVE (CARICA LA FOTO: multipart, campo "file") ----------------------

    @PutMapping (value = "/immagine", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public AccountDTO caricaImmagine(@AuthenticationPrincipal Long accountId,
            @RequestParam ("file") MultipartFile file) throws IOException {
        return avatarService.salvaImmagine(accountId, file.getBytes());
    }

    // ---------------------- GET (LA MIA FOTO) ----------------------

    // "private, no-cache": il browser può tenerla, ma prima di riusarla chiede al server (ETag),
    // che risponde solo a chi ha ancora la sessione.
    @GetMapping ("/immagine")
    public ResponseEntity<byte[]> getImmagine(@AuthenticationPrincipal Long accountId) {
        AvatarService.Foto foto = avatarService.getImmagine(accountId);
        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_PNG)
                .cacheControl(CacheControl.noCache().cachePrivate())
                .eTag(Long.toString(foto.versione()))
                .body(foto.png());
    }

    // ---------------------- DELETE (RIMUOVE LA FOTO) ----------------------

    @DeleteMapping ("/immagine")
    public AccountDTO rimuoviImmagine(@AuthenticationPrincipal Long accountId) {
        return avatarService.rimuoviImmagine(accountId);
    }
}
