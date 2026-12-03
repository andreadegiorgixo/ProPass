package com.pro.pass.controller;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.pro.pass.dto.ConversioneDTO;
import com.pro.pass.dto.DatiDaConvertireDTO;
import com.pro.pass.entity.TipoAttivita;
import com.pro.pass.service.AccountService;
import com.pro.pass.service.AttivitaService;
import com.pro.pass.service.ConversioneService;
import com.pro.pass.service.SessioneRegistro;
import com.pro.pass.service.TentativiConfermaService;

import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;

// Il passaggio, una volta sola, degli account esistenti alla cifratura nel browser.
@RestController
@RequestMapping ("/conversione")
@RequiredArgsConstructor
public class ConversioneController {

    private final ConversioneService conversioneService;
    private final AccountService accountService;
    private final TentativiConfermaService tentativiConfermaService;
    private final SessioneRegistro sessioneRegistro;
    private final AttivitaService attivitaService;

    @GetMapping
    public ResponseEntity<DatiDaConvertireDTO> dati(@AuthenticationPrincipal Long accountId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(conversioneService.dati(accountId));
    }

    @PostMapping
    public void converti(@AuthenticationPrincipal Long accountId, @RequestBody ConversioneDTO richiesta,
            HttpServletRequest request) {
        tentativiConfermaService.registraTentativo(accountId);
        accountService.verificaPassword(accountId, richiesta.passwordAttuale());
        tentativiConfermaService.azzera(accountId);
        conversioneService.converti(accountId, richiesta);
        sessioneRegistro.revocaAltre(accountId, request.getSession(false));
        attivitaService.registra(accountId, TipoAttivita.CIFRATURA_ATTIVATA, request);
    }
}
