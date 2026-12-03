package com.pro.pass.exception;

import com.pro.pass.exception.AccountException.EmailDaVerificareException;
import com.pro.pass.exception.AccountException.RegistrazioniChiuseException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import com.pro.pass.exception.AccountException.AccountNonEsistenteException;
import com.pro.pass.exception.AccountException.CodiceRichiestoException;
import com.pro.pass.exception.AccountException.CredenzialiNonValideException;
import com.pro.pass.exception.AccountException.EmailGiaEsistenteException;
import com.pro.pass.exception.AccountException.PasswordAccountErrataException;
import com.pro.pass.exception.AccountException.RichiestaErrataCampiNonInseritiException;
import com.pro.pass.exception.AccountException.TroppiTentativiException;
import com.pro.pass.exception.AvatarException.ImmagineNonTrovataException;
import com.pro.pass.exception.AvatarException.ImmagineNonValidaException;
import com.pro.pass.exception.PasswordException.ConversioneRichiestaException;
import com.pro.pass.exception.PasswordException.PasswordModificataAltroveException;
import com.pro.pass.exception.PasswordException.PasswordNonTrovataTramiteIdException;

// Traduce le eccezioni del service nel codice HTTP giusto, invece di un 500 generico.
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(AccountNonEsistenteException.class)
    public ProblemDetail accountNonEsistente(AccountNonEsistenteException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
    }

    @ExceptionHandler(EmailGiaEsistenteException.class)
    public ProblemDetail emailGiaEsistente(EmailGiaEsistenteException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, e.getMessage());
    }

    @ExceptionHandler(RichiestaErrataCampiNonInseritiException.class)
    public ProblemDetail richiestaErrata(RichiestaErrataCampiNonInseritiException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, e.getMessage());
    }

    @ExceptionHandler(CredenzialiNonValideException.class)
    public ProblemDetail credenzialiNonValide(CredenzialiNonValideException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, e.getMessage());
    }
    
    @ExceptionHandler(PasswordNonTrovataTramiteIdException.class)
    public ProblemDetail passwordNonTrovata(PasswordNonTrovataTramiteIdException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
    }

    @ExceptionHandler(ConversioneRichiestaException.class)
    public ProblemDetail conversioneRichiesta(ConversioneRichiestaException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, e.getMessage());
    }

    // La seconda eccezione scatta se due salvataggi arrivano insieme (colonna versione).
    @ExceptionHandler({ PasswordModificataAltroveException.class, ObjectOptimisticLockingFailureException.class })
    public ProblemDetail passwordModificataAltrove(RuntimeException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT,
                e instanceof PasswordModificataAltroveException ? e.getMessage()
                        : "Questa password è stata modificata altrove: ricarica e riprova");
    }

    // 401 con un segnale in più: il frontend mostra il campo del codice.
    @ExceptionHandler(CodiceRichiestoException.class)
    public ProblemDetail codiceRichiesto(CodiceRichiestoException e) {
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, e.getMessage());
        problema.setProperty("richiedeCodice", true);
        return problema;
    }

    // 403 con un segnale in più: il frontend offre di rispedire il link.
    @ExceptionHandler(EmailDaVerificareException.class)
    public ProblemDetail emailDaVerificare(EmailDaVerificareException e) {
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(HttpStatus.FORBIDDEN, e.getMessage());
        problema.setProperty("daVerificare", true);
        return problema;
    }

    @ExceptionHandler(RegistrazioniChiuseException.class)
    public ProblemDetail registrazioniChiuse(RegistrazioniChiuseException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.FORBIDDEN, e.getMessage());
    }

    @ExceptionHandler(ImmagineNonValidaException.class)
    public ProblemDetail immagineNonValida(ImmagineNonValidaException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, e.getMessage());
    }

    @ExceptionHandler(ImmagineNonTrovataException.class)
    public ProblemDetail immagineNonTrovata(ImmagineNonTrovataException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ProblemDetail vincoloViolato(DataIntegrityViolationException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT,
                "Operazione non valida: un dato univoco (es. l'email) è già in uso");
    }

    @ExceptionHandler(PasswordAccountErrataException.class)
    public ProblemDetail passwordAccountErrata(PasswordAccountErrataException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.FORBIDDEN, e.getMessage());
    }

    @ExceptionHandler(TroppiTentativiException.class)
    public ProblemDetail troppiTentativi(TroppiTentativiException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.TOO_MANY_REQUESTS, e.getMessage());
    }

    // Limite globale degli upload (application.properties); la foto del profilo ne ha uno suo, più basso.
    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ProblemDetail fileTroppoGrande(MaxUploadSizeExceededException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONTENT_TOO_LARGE, "Il file è troppo grande");
    }
}
