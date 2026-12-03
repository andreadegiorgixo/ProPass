package com.pro.pass.service;

import java.util.Base64;
import java.util.regex.Pattern;

import com.pro.pass.dto.Kdf;
import com.pro.pass.dto.Sigillo;
import com.pro.pass.exception.AccountException.RichiestaErrataCampiNonInseritiException;

// Controlli di forma su ciò che il browser cifra. Il contenuto resta, per costruzione, illeggibile.
public final class Cifrati {

    public static final int BYTE_CHIAVE = 32;
    public static final int BYTE_SALE = 16;
    private static final int BYTE_IV = 12;
    private static final int BYTE_TAG = 16;

    public static final int MAX_VOCE = 400_000;
    public static final int MAX_PREFERENZA = 1_000_000;

    private static final Pattern UID =
            Pattern.compile("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");

    private Cifrati() {
    }

    public static String chiave(String base64) {
        richiedi(byteDi(base64) == BYTE_CHIAVE, "Chiave non valida");
        return base64;
    }

    public static String sale(String base64) {
        richiedi(byteDi(base64) == BYTE_SALE, "Sale non valido");
        return base64;
    }

    // Sotto il minimo Argon2id non protegge abbastanza: il server non accetta parametri deboli.
    public static Kdf kdf(Kdf kdf) {
        richiedi(kdf != null && kdf.memoria() >= 19 * 1024 && kdf.memoria() <= 1024 * 1024
                && kdf.iterazioni() >= 2 && kdf.iterazioni() <= 10
                && kdf.parallelismo() >= 1 && kdf.parallelismo() <= 4, "Parametri di derivazione non validi");
        return kdf;
    }

    /** La chiave del vault avvolta: 32 byte più il tag di autenticazione. */
    public static String chiaveAvvolta(Sigillo sigillo) {
        String compatto = compatto(sigillo, 100);
        richiedi(byteDi(sigillo.ct()) == BYTE_CHIAVE + BYTE_TAG, "Chiave del vault non valida");
        return compatto;
    }

    /** Controlla un blocco cifrato e lo riduce alla forma "iv.ct" in cui si salva. */
    public static String compatto(Sigillo sigillo, int massimo) {
        richiedi(sigillo != null && sigillo.ct() != null && sigillo.ct().length() <= massimo, "Dati cifrati non validi");
        richiedi(byteDi(sigillo.iv()) == BYTE_IV && byteDi(sigillo.ct()) >= BYTE_TAG, "Dati cifrati non validi");
        return sigillo.iv() + "." + sigillo.ct();
    }

    public static Sigillo sigillo(String compatto) {
        int punto = compatto.indexOf('.');
        return new Sigillo(compatto.substring(0, punto), compatto.substring(punto + 1));
    }

    public static String uid(String uid) {
        richiedi(uid != null && UID.matcher(uid).matches(), "Identificativo della voce non valido");
        return uid;
    }

    private static int byteDi(String base64) {
        if (base64 == null || base64.isEmpty()) {
            return -1;
        }
        try {
            return Base64.getDecoder().decode(base64).length;
        } catch (IllegalArgumentException e) {
            return -1;
        }
    }

    private static void richiedi(boolean condizione, String messaggio) {
        if (!condizione) {
            throw new RichiestaErrataCampiNonInseritiException(messaggio);
        }
    }
}
