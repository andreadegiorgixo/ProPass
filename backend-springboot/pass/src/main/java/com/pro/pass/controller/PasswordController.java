package com.pro.pass.controller;

import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.pro.pass.dto.ConfigurazioneGoogleDTO;
import com.pro.pass.dto.ImportazioneDTO;
import com.pro.pass.dto.ModificaVoceDTO;
import com.pro.pass.dto.NuovaVoceDTO;
import com.pro.pass.dto.VoceDTO;
import com.pro.pass.entity.TipoAttivita;
import com.pro.pass.service.AttivitaService;
import com.pro.pass.service.PasswordService;

import jakarta.servlet.http.HttpServletRequest;

// Ogni endpoint lavora solo sulle voci dell'account in sessione: l'id dell'account
// arriva da @AuthenticationPrincipal, mai dall'URL o dal body.
@RestController
@RequestMapping ("/password")
public class PasswordController {

    private final PasswordService passwordService;
    private final AttivitaService attivitaService;
    private final String googleClientId;

    public PasswordController(PasswordService passwordService, AttivitaService attivitaService,
            @Value("${app.google.client-id:}") String googleClientId) {
        this.passwordService = passwordService;
        this.attivitaService = attivitaService;
        this.googleClientId = googleClientId.isBlank() ? null : googleClientId.strip();
    }

    // ---------------------- LETTURA ----------------------

    @GetMapping
    public List<VoceDTO> elenco(@AuthenticationPrincipal Long accountId) {
        return passwordService.elenco(accountId);
    }

    // ---------------------- SCRITTURA ----------------------

    @PostMapping
    public VoceDTO crea(@AuthenticationPrincipal Long accountId, @RequestBody NuovaVoceDTO nuova,
            HttpServletRequest request) {
        VoceDTO creata = passwordService.crea(accountId, nuova);
        attivitaService.registra(accountId, TipoAttivita.PASSWORD_CREATA, creata.id(), request);
        return creata;
    }

    @PutMapping ("/{id}")
    public VoceDTO modifica(@AuthenticationPrincipal Long accountId, @PathVariable Long id,
            @RequestBody ModificaVoceDTO modifica, HttpServletRequest request) {
        VoceDTO aggiornata = passwordService.modifica(accountId, id, modifica);
        attivitaService.registra(accountId, TipoAttivita.PASSWORD_MODIFICATA, id, request);
        return aggiornata;
    }

    @PostMapping ("/importazione")
    public List<VoceDTO> importa(@AuthenticationPrincipal Long accountId, @RequestBody ImportazioneDTO importazione,
            HttpServletRequest request) {
        List<VoceDTO> salvate = passwordService.importa(accountId, importazione);
        attivitaService.registra(accountId, TipoAttivita.IMPORTAZIONE, request);
        return salvate;
    }

    @DeleteMapping ("/{id}")
    public void sposta(@AuthenticationPrincipal Long accountId, @PathVariable Long id, HttpServletRequest request) {
        passwordService.sposta(accountId, id);
        attivitaService.registra(accountId, TipoAttivita.PASSWORD_CESTINATA, id, request);
    }

    // ---------------------- CESTINO ----------------------

    @GetMapping ("/cestino")
    public List<VoceDTO> cestino(@AuthenticationPrincipal Long accountId) {
        return passwordService.cestino(accountId);
    }

    @PostMapping ("/cestino/{id}/ripristino")
    public VoceDTO ripristina(@AuthenticationPrincipal Long accountId, @PathVariable Long id,
            HttpServletRequest request) {
        VoceDTO ripristinata = passwordService.ripristina(accountId, id);
        attivitaService.registra(accountId, TipoAttivita.PASSWORD_RIPRISTINATA, id, request);
        return ripristinata;
    }

    @DeleteMapping ("/cestino/{id}")
    public void eliminaDefinitivamente(@AuthenticationPrincipal Long accountId, @PathVariable Long id,
            HttpServletRequest request) {
        passwordService.eliminaDefinitivamente(accountId, id);
        attivitaService.registra(accountId, TipoAttivita.PASSWORD_CANCELLATA, id, request);
    }

    @DeleteMapping ("/cestino")
    public void svuotaCestino(@AuthenticationPrincipal Long accountId, HttpServletRequest request) {
        passwordService.svuotaCestino(accountId);
        attivitaService.registra(accountId, TipoAttivita.CESTINO_SVUOTATO, request);
    }

    // ---------------------- GOOGLE FOGLI ----------------------

    // L'ID client OAuth non è un segreto; il collegamento con Google avviene tutto nel browser.
    @GetMapping ("/google")
    public ConfigurazioneGoogleDTO google() {
        return new ConfigurazioneGoogleDTO(googleClientId);
    }
}
