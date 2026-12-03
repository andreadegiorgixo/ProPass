package com.pro.pass.exception.AccountException;

// Conferma con la password dell'account fallita, a sessione già aperta (non è un 401).
public class PasswordAccountErrataException extends RuntimeException {
    public PasswordAccountErrataException(String message) {
        super(message);
    }
}
