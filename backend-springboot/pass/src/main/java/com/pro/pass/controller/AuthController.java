package com.pro.pass.controller;

import com.pro.pass.service.AvvisiService;
import com.pro.pass.service.Freno;
import com.pro.pass.service.VerificaEmailService;
import java.util.List;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.pro.pass.dto.AccountDTO;
import com.pro.pass.dto.ChiaveRecuperoDTO;
import com.pro.pass.dto.ChiaveVaultDTO;
import com.pro.pass.dto.CompletaRecuperoDTO;
import com.pro.pass.dto.ConfermaPasswordDTO;
import com.pro.pass.dto.IniziaRecuperoDTO;
import com.pro.pass.dto.ParametriChiaveDTO;
import com.pro.pass.dto.PreloginDTO;
import com.pro.pass.dto.LoginRequestDTO;
import com.pro.pass.entity.TipoAttivita;
import com.pro.pass.exception.AccountException.CodiceRichiestoException;
import com.pro.pass.exception.AccountException.CredenzialiNonValideException;
import com.pro.pass.exception.AccountException.PasswordAccountErrataException;
import com.pro.pass.service.AccountService;
import com.pro.pass.service.AttivitaService;
import com.pro.pass.service.ChiaviService;
import com.pro.pass.service.DueFattoriService;
import com.pro.pass.service.SessioneRegistro;
import com.pro.pass.service.TentativiAccessoService;
import com.pro.pass.service.TentativiConfermaService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;

// Il logout è gestito da Spring Security su POST /auth/logout (vedi SecurityConfig).
@RestController
@RequestMapping ("/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AccountService accountService;
    private final DueFattoriService dueFattoriService;
    private final TentativiAccessoService tentativiAccessoService;
    private final SessioneRegistro sessioneRegistro;
    private final AttivitaService attivitaService;
    private final TentativiConfermaService tentativiConfermaService;
    private final ChiaviService chiaviService;
    private final VerificaEmailService verificaEmailService;
    private final AvvisiService avvisiService;
    private final Freno freno;
    private final SecurityContextRepository securityContextRepository = new HttpSessionSecurityContextRepository();

    // ---------------------- LOGIN ----------------------

    @PostMapping ("/login")
    public AccountDTO login(@RequestBody LoginRequestDTO loginRequest, HttpServletRequest request,
            HttpServletResponse response) {
        String email = loginRequest.getEmail();
        String ip = Freno.indirizzo(request.getRemoteAddr());
        // Oltre al limite per email e indirizzo, uno per indirizzo soltanto: chi prova una password
        // su tante email diverse si ferma lo stesso.
        freno.richiedi(Freno.Tipo.ACCESSO_IP, ip);
        tentativiAccessoService.registraTentativo(email, request.getRemoteAddr());
        AccountDTO account;
        try {
            account = accountService.autentica(email, loginRequest.getPassword());
        } catch (CredenzialiNonValideException e) {
            Long id = accountService.idPerEmail(email);
            if (id != null) {
                attivitaService.registra(id, TipoAttivita.ACCESSO_FALLITO, request);
            }
            throw e;
        }
        // La password è giusta: se l'indirizzo non è confermato serve il link spedito per email.
        verificaEmailService.confermaAccesso(account.getId(), loginRequest.getTokenVerifica());
        secondoPassaggio(account.getId(), loginRequest.getCodice(), request);
        tentativiAccessoService.azzera(email, request.getRemoteAddr());
        // Un accesso riuscito non consuma il limite di chi condivide lo stesso indirizzo.
        freno.restituisci(Freno.Tipo.ACCESSO_IP, ip);

        apriSessione(account.getId(), request, response);
        attivitaService.registra(account.getId(), TipoAttivita.ACCESSO, request);

        return account;
    }

    private void apriSessione(Long accountId, HttpServletRequest request, HttpServletResponse response) {
        // Cambia l'id di una sessione già esistente: evita il "session fixation".
        if (request.getSession(false) != null) {
            request.changeSessionId();
        }

        // Il "principal" è l'id dell'account: i controller lo ricevono con @AuthenticationPrincipal.
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(accountId, null, List.of()));
        SecurityContextHolder.setContext(context);
        securityContextRepository.saveContext(context, request, response);
        sessioneRegistro.registra(accountId, request);
    }

    // ---------------------- VERIFICA DELL'EMAIL ----------------------

    // Risponde sempre allo stesso modo, che l'indirizzo esista o no.
    @PostMapping ("/verifica/reinvia")
    public void reinvia(@RequestBody PreloginDTO richiesta, HttpServletRequest request) {
        freno.richiedi(Freno.Tipo.REINVIO_IP, Freno.indirizzo(request.getRemoteAddr()));
        verificaEmailService.reinvia(richiesta.email());
    }

    // ---------------------- CHIAVI ----------------------

    @PostMapping ("/prelogin")
    public ParametriChiaveDTO prelogin(@RequestBody PreloginDTO richiesta, HttpServletRequest request) {
        freno.richiedi(Freno.Tipo.PRELOGIN_IP, Freno.indirizzo(request.getRemoteAddr()));
        return chiaviService.parametri(richiesta.email());
    }

    @GetMapping ("/chiave")
    public ChiaveVaultDTO chiave(@AuthenticationPrincipal Long accountId) {
        return chiaviService.chiaveVault(accountId);
    }

    // ---------------------- RECUPERO CON LA CHIAVE ----------------------

    @PostMapping ("/recupero/inizia")
    public ChiaveRecuperoDTO iniziaRecupero(@RequestBody IniziaRecuperoDTO richiesta, HttpServletRequest request) {
        freno.richiedi(Freno.Tipo.RECUPERO_IP, Freno.indirizzo(request.getRemoteAddr()));
        tentativiAccessoService.registraTentativo("recupero:" + richiesta.email(), request.getRemoteAddr());
        return new ChiaveRecuperoDTO(chiaviService.chiaveVaultDiRecupero(richiesta.email(), richiesta.chiaveRecupero()));
    }

    // Chi ha la chiave di recupero imposta una password nuova; la 2FA, se c'è, resta richiesta.
    @PostMapping ("/recupero/completa")
    public AccountDTO completaRecupero(@RequestBody CompletaRecuperoDTO richiesta, HttpServletRequest request,
            HttpServletResponse response) {
        freno.richiedi(Freno.Tipo.RECUPERO_IP, Freno.indirizzo(request.getRemoteAddr()));
        String contatore = "recupero:" + richiesta.email();
        tentativiAccessoService.registraTentativo(contatore, request.getRemoteAddr());
        Long accountId = chiaviService.verificaRecupero(richiesta.email(), richiesta.chiaveRecupero()).getId();
        secondoPassaggio(accountId, richiesta.codice(), request);
        chiaviService.completaRecupero(richiesta);
        tentativiAccessoService.azzera(contatore, request.getRemoteAddr());

        sessioneRegistro.revocaAltre(accountId, null);
        apriSessione(accountId, request, response);
        attivitaService.registra(accountId, TipoAttivita.ACCESSO_RECUPERATO, request);
        avvisiService.avvisa(accountId, "l'accesso è stato recuperato con la chiave di recupero");
        return accountService.getAccountDTOById(accountId);
    }

    // Con la verifica in due passaggi attiva la password da sola non apre la sessione.
    private void secondoPassaggio(Long accountId, String codice, HttpServletRequest request) {
        if (!dueFattoriService.attiva(accountId)) {
            return;
        }
        if (codice == null || codice.isBlank()) {
            throw new CodiceRichiestoException("Inserisci il codice di verifica");
        }
        switch (dueFattoriService.verifica(accountId, codice)) {
            case NON_VALIDO -> {
                attivitaService.registra(accountId, TipoAttivita.ACCESSO_FALLITO, request);
                throw new CodiceRichiestoException("Il codice di verifica non è corretto");
            }
            case CODICE_RISERVA -> attivitaService.registra(accountId, TipoAttivita.CODICE_RISERVA_USATO, request);
            case TOTP -> {
            }
        }
    }

    // ---------------------- BLOCCO E SBLOCCO ----------------------

    @PostMapping ("/blocca")
    public void blocca(HttpServletRequest request) {
        sessioneRegistro.blocca(request.getSession());
    }

    @PostMapping ("/sblocca")
    public void sblocca(@AuthenticationPrincipal Long accountId, @RequestBody ConfermaPasswordDTO richiesta,
            HttpServletRequest request) {
        tentativiConfermaService.registraTentativo(accountId);
        try {
            accountService.verificaPassword(accountId, richiesta.getPassword());
        } catch (PasswordAccountErrataException e) {
            attivitaService.registra(accountId, TipoAttivita.SBLOCCO_FALLITO, request);
            throw e;
        }
        tentativiConfermaService.azzera(accountId);
        sessioneRegistro.sblocca(request.getSession());
    }
}
