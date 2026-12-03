package com.pro.pass.exception.AccountException;

// La password è giusta ma l'indirizzo email non è ancora confermato.
public class EmailDaVerificareException extends RuntimeException {
    public EmailDaVerificareException(String message) {
        super(message);
    }
}
