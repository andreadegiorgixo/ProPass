package com.pro.pass.exception.PasswordException;

// L'operazione riguarda la cifratura nel browser e l'account è nello stato sbagliato per farla.
public class ConversioneRichiestaException extends RuntimeException {
    public ConversioneRichiestaException(String message) {
        super(message);
    }
}
