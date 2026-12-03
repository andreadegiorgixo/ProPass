package com.pro.pass.controller;

import com.pro.pass.config.ImpostazioniApp;
import com.pro.pass.dto.RegistrazioneDTO;
import com.pro.pass.dto.TokenDTO;
import com.pro.pass.service.AvvisiService;
import com.pro.pass.service.Freno;
import com.pro.pass.service.Indirizzo;
import com.pro.pass.service.RegistrazioneService;
import com.pro.pass.service.VerificaEmailService;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.pro.pass.dto.AccountDTO;
import com.pro.pass.dto.AccountRequestDTO;
import com.pro.pass.dto.ConfermaPasswordDTO;
import com.pro.pass.dto.CredenzialiDTO;
import com.pro.pass.dto.RecuperoDTO;
import com.pro.pass.dto.EliminaAccountDTO;
import com.pro.pass.entity.TipoAttivita;
import com.pro.pass.exception.AccountException.RichiestaErrataCampiNonInseritiException;
import com.pro.pass.service.AccountService;
import com.pro.pass.service.AttivitaService;
import com.pro.pass.service.ChiaviService;
import com.pro.pass.service.SessioneRegistro;
import com.pro.pass.service.TentativiConfermaService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;


@RestController
@RequestMapping ("/account")
@RequiredArgsConstructor
public class AccountController {

    private final AccountService accountService;
    private final ChiaviService chiaviService;
    private final TentativiConfermaService tentativiConfermaService;
    private final SessioneRegistro sessioneRegistro;
    private final AttivitaService attivitaService;
    private final RegistrazioneService registrazioneService;
    private final VerificaEmailService verificaEmailService;
    private final AvvisiService avvisiService;
    private final Freno freno;
    private final ImpostazioniApp app;

    // ---------------------- CREATE (REGISTRAZIONE, APERTA A TUTTI) ----------------------

    @PostMapping
    public RegistrazioneDTO createAccount(@RequestBody AccountRequestDTO accountRequestDTO, HttpServletRequest request) {
        freno.richiedi(Freno.Tipo.REGISTRAZIONE_IP, Freno.indirizzo(request.getRemoteAddr()));
        return registrazioneService.registra(accountRequestDTO);
    }

    // ---------------------- GET (IL MIO ACCOUNT: L'ID VIENE DALLA SESSIONE, NON DALL'URL) ----------------------

    @GetMapping ("/me")
    public AccountDTO getMyAccount(@AuthenticationPrincipal Long accountId) {
        return conAttesa(accountService.getAccountDTOById(accountId));
    }

    // ---------------------- UPDATE (MODIFICA IL MIO ACCOUNT) ----------------------

    // Cambiare email richiede la password: una sessione lasciata aperta non basta.
    @PutMapping ("/me")
    public AccountDTO updateMyAccount(@AuthenticationPrincipal Long accountId,
            @RequestBody AccountRequestDTO accountRequestDTO, HttpServletRequest request) {
        boolean email = accountService.cambiaEmail(accountId, accountRequestDTO);
        String nuova = null;
        if (email) {
            nuova = Indirizzo.richiedi(accountRequestDTO.getEmail());
            conferma(accountId, accountRequestDTO.getPasswordAttuale());
        }
        AccountDTO aggiornato = accountService.updateAccountDTO(accountId, accountRequestDTO);
        if (email) {
            if (app.email().verifica()) {
                freno.richiedi(Freno.Tipo.REINVIO_IP, Freno.indirizzo(request.getRemoteAddr()));
                verificaEmailService.richiediCambio(accountId, nuova);
                // La stessa risposta anche se l'indirizzo è di qualcun altro.
                aggiornato.setEmailInAttesa(nuova);
                return aggiornato;
            }
            attivitaService.registra(accountId, TipoAttivita.EMAIL_CAMBIATA, request);
        }
        return conAttesa(aggiornato);
    }

    @PostMapping ("/me/email/conferma")
    public AccountDTO confermaEmail(@AuthenticationPrincipal Long accountId, @RequestBody TokenDTO richiesta,
            HttpServletRequest request) {
        verificaEmailService.confermaCambio(accountId, richiesta.token());
        sessioneRegistro.revocaAltre(accountId, request.getSession(false));
        attivitaService.registra(accountId, TipoAttivita.EMAIL_CAMBIATA, request);
        return accountService.getAccountDTOById(accountId);
    }

    // ---------------------- PASSWORD PRINCIPALE, CHIAVE DI RECUPERO, ESPORTAZIONE ----------------------

    @PutMapping ("/me/credenziali")
    public void cambiaPassword(@AuthenticationPrincipal Long accountId, @RequestBody CredenzialiDTO nuove,
            HttpServletRequest request) {
        conferma(accountId, nuove.passwordAttuale());
        chiaviService.cambiaPassword(accountId, nuove);
        // Chi era entrato con la password vecchia resta fuori.
        sessioneRegistro.revocaAltre(accountId, request.getSession(false));
        attivitaService.registra(accountId, TipoAttivita.PASSWORD_ACCOUNT_CAMBIATA, request);
        avvisiService.avvisa(accountId, "la password principale è stata cambiata");
    }

    @PutMapping ("/me/recupero")
    public void cambiaRecupero(@AuthenticationPrincipal Long accountId, @RequestBody RecuperoDTO nuovo,
            HttpServletRequest request) {
        conferma(accountId, nuovo.passwordAttuale());
        chiaviService.cambiaRecupero(accountId, nuovo);
        attivitaService.registra(accountId, TipoAttivita.CHIAVE_RECUPERO_CAMBIATA, request);
        avvisiService.avvisa(accountId, "la chiave di recupero è stata sostituita");
    }

    // Il file lo prepara il browser: qui si richiede di nuovo la password e si annota l'esportazione.
    @PostMapping ("/me/esportazione")
    public void esportazione(@AuthenticationPrincipal Long accountId, @RequestBody ConfermaPasswordDTO richiesta,
            HttpServletRequest request) {
        conferma(accountId, richiesta.getPassword());
        attivitaService.registra(accountId, TipoAttivita.ESPORTAZIONE, request);
    }

    // ---------------------- DELETE (ELIMINA IL MIO ACCOUNT E CHIUDE LE SESSIONI) ----------------------

    @DeleteMapping ("/me")
    public void deleteMyAccount(@AuthenticationPrincipal Long accountId, @RequestBody EliminaAccountDTO richiesta,
            Authentication authentication, HttpServletRequest request, HttpServletResponse response) {
        if (!"ELIMINA".equals(richiesta.conferma())) {
            throw new RichiestaErrataCampiNonInseritiException("Scrivi ELIMINA per confermare");
        }
        conferma(accountId, richiesta.password());
        accountService.deleteAccountById(accountId);
        sessioneRegistro.revocaAltre(accountId, request.getSession(false));
        new SecurityContextLogoutHandler().logout(request, response, authentication);
    }

    private void conferma(Long accountId, String password) {
        tentativiConfermaService.registraTentativo(accountId);
        accountService.verificaPassword(accountId, password);
        tentativiConfermaService.azzera(accountId);
    }

    private AccountDTO conAttesa(AccountDTO account) {
        account.setEmailInAttesa(verificaEmailService.emailInAttesa(account.getId()));
        return account;
    }
}
