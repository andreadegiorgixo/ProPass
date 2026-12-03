package com.pro.pass.service;

import java.util.Locale;
import java.util.regex.Pattern;

import com.pro.pass.exception.AccountException.RichiestaErrataCampiNonInseritiException;

// Le email si confrontano e si salvano sempre allo stesso modo: senza spazi attorno e in minuscolo.
public final class Indirizzo {

    private static final int MASSIMO = 254;
    // Niente spazi, virgole o parentesi angolari: un indirizzo non deve poter diventare due destinatari.
    private static final Pattern FORMA =
            Pattern.compile("[^\\s@,;:<>()\"\\\\\\[\\]]+@[^\\s@,;:<>()\"\\\\\\[\\]]+\\.[a-z0-9-]{2,}");

    private Indirizzo() {
    }

    /** Per le ricerche: non controlla la forma. */
    public static String normalizza(String email) {
        return email == null ? "" : email.strip().toLowerCase(Locale.ROOT);
    }

    /** Per i dati nuovi: rifiuta ciò che non è un indirizzo. */
    public static String richiedi(String email) {
        String pulita = normalizza(email);
        if (pulita.length() > MASSIMO || !FORMA.matcher(pulita).matches()) {
            throw new RichiestaErrataCampiNonInseritiException("Inserisci un indirizzo email valido");
        }
        return pulita;
    }
}
