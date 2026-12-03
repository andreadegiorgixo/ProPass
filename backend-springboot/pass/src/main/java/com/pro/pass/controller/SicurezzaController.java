package com.pro.pass.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.pro.pass.dto.AttivitaDTO;
import com.pro.pass.dto.CodiceDTO;
import com.pro.pass.dto.CodiciRiservaDTO;
import com.pro.pass.dto.ConfermaPasswordDTO;
import com.pro.pass.dto.DisattivaTotpDTO;
import com.pro.pass.dto.PreparazioneTotpDTO;
import com.pro.pass.dto.SessioneDTO;
import com.pro.pass.dto.StatoSicurezzaDTO;
import com.pro.pass.entity.TipoAttivita;
import com.pro.pass.exception.AccountException.RichiestaErrataCampiNonInseritiException;
import com.pro.pass.service.AccountService;
import com.pro.pass.service.AttivitaService;
import com.pro.pass.service.AvvisiService;
import com.pro.pass.service.DueFattoriService;
import com.pro.pass.service.SessioneRegistro;
import com.pro.pass.service.TentativiConfermaService;

import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;

// Verifica in due passaggi, sessioni aperte e registro attività dell'account in sessione.
@RestController
@RequestMapping ("/account/me")
@RequiredArgsConstructor
public class SicurezzaController {

    private final DueFattoriService dueFattoriService;
    private final SessioneRegistro sessioneRegistro;
    private final AttivitaService attivitaService;
    private final AccountService accountService;
    private final TentativiConfermaService tentativiConfermaService;
    private final AvvisiService avvisiService;

    // ---------------------- VERIFICA IN DUE PASSAGGI ----------------------

    @GetMapping ("/sicurezza")
    public StatoSicurezzaDTO stato(@AuthenticationPrincipal Long accountId) {
        return dueFattoriService.stato(accountId);
    }

    // Serve la password: chi trovasse la sessione aperta potrebbe altrimenti chiudere fuori il proprietario.
    @PostMapping ("/2fa/prepara")
    public PreparazioneTotpDTO prepara(@AuthenticationPrincipal Long accountId,
            @RequestBody ConfermaPasswordDTO richiesta) {
        tentativiConfermaService.registraTentativo(accountId);
        accountService.verificaPassword(accountId, richiesta.getPassword());
        tentativiConfermaService.azzera(accountId);
        return dueFattoriService.prepara(accountId);
    }

    @PostMapping ("/2fa/attiva")
    public CodiciRiservaDTO attiva(@AuthenticationPrincipal Long accountId, @RequestBody CodiceDTO richiesta,
            HttpServletRequest request) {
        tentativiConfermaService.registraTentativo(accountId);
        CodiciRiservaDTO codici = dueFattoriService.conferma(accountId, richiesta.codice());
        tentativiConfermaService.azzera(accountId);
        attivitaService.registra(accountId, TipoAttivita.DUE_FATTORI_ATTIVATI, request);
        return codici;
    }

    // Per spegnerla servono la password dell'account e un codice: una sessione lasciata aperta non basta.
    @PostMapping ("/2fa/disattiva")
    public void disattiva(@AuthenticationPrincipal Long accountId, @RequestBody DisattivaTotpDTO richiesta,
            HttpServletRequest request) {
        tentativiConfermaService.registraTentativo(accountId);
        accountService.verificaPassword(accountId, richiesta.password());
        if (dueFattoriService.verifica(accountId, richiesta.codice()) == DueFattoriService.Esito.NON_VALIDO) {
            throw new RichiestaErrataCampiNonInseritiException("Il codice non è corretto");
        }
        dueFattoriService.disattiva(accountId);
        tentativiConfermaService.azzera(accountId);
        attivitaService.registra(accountId, TipoAttivita.DUE_FATTORI_DISATTIVATI, request);
        avvisiService.avvisa(accountId, "la verifica in due passaggi è stata disattivata");
    }

    // ---------------------- SESSIONI ----------------------

    @GetMapping ("/sessioni")
    public List<SessioneDTO> sessioni(@AuthenticationPrincipal Long accountId, HttpServletRequest request) {
        return sessioneRegistro.elenco(accountId, request.getSession(false));
    }

    @DeleteMapping ("/sessioni/{id}")
    public void revoca(@AuthenticationPrincipal Long accountId, @PathVariable String id, HttpServletRequest request) {
        if (!sessioneRegistro.revoca(accountId, id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Sessione non trovata");
        }
        attivitaService.registra(accountId, TipoAttivita.SESSIONE_REVOCATA, request);
    }

    @DeleteMapping ("/sessioni")
    public void revocaAltre(@AuthenticationPrincipal Long accountId, HttpServletRequest request) {
        sessioneRegistro.revocaAltre(accountId, request.getSession(false));
        attivitaService.registra(accountId, TipoAttivita.SESSIONE_REVOCATA, request);
    }

    // ---------------------- REGISTRO ATTIVITÀ ----------------------

    @GetMapping ("/attivita")
    public List<AttivitaDTO> attivita(@AuthenticationPrincipal Long accountId) {
        return attivitaService.ultime(accountId);
    }
}
