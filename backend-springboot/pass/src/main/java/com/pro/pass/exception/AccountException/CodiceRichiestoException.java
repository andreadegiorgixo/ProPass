package com.pro.pass.exception.AccountException;

// La password è giusta ma manca (o non vale) il codice della verifica in due passaggi.
public class CodiceRichiestoException extends RuntimeException {
    public CodiceRichiestoException(String message) {
        super(message);
    }
}
