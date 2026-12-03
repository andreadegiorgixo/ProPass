package com.pro.pass.service;

import java.nio.ByteBuffer;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.nio.charset.StandardCharsets;
import java.util.OptionalLong;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

// Codici a tempo secondo RFC 6238 (HMAC-SHA1, 30 secondi, 6 cifre): quelli delle app di autenticazione.
final class Totp {

    private static final String BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    static final long PASSO_SECONDI = 30;

    private Totp() {
    }

    static byte[] nuovoSegreto(SecureRandom random) {
        byte[] segreto = new byte[20];
        random.nextBytes(segreto);
        return segreto;
    }

    static String base32(byte[] dati) {
        StringBuilder testo = new StringBuilder();
        int buffer = 0;
        int bit = 0;
        for (byte b : dati) {
            buffer = (buffer << 8) | (b & 0xff);
            bit += 8;
            while (bit >= 5) {
                testo.append(BASE32.charAt((buffer >> (bit - 5)) & 31));
                bit -= 5;
            }
        }
        if (bit > 0) {
            testo.append(BASE32.charAt((buffer << (5 - bit)) & 31));
        }
        return testo.toString();
    }

    static byte[] daBase32(String testo) {
        ByteBuffer dati = ByteBuffer.allocate(testo.length() * 5 / 8);
        int buffer = 0;
        int bit = 0;
        for (char c : testo.toCharArray()) {
            int valore = BASE32.indexOf(c);
            if (valore < 0) {
                throw new IllegalArgumentException("Carattere non valido");
            }
            buffer = (buffer << 5) | valore;
            bit += 5;
            if (bit >= 8) {
                dati.put((byte) (buffer >> (bit - 8)));
                bit -= 8;
            }
        }
        return dati.array();
    }

    static String codice(byte[] segreto, long passo) {
        try {
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(segreto, "HmacSHA1"));
            byte[] hash = mac.doFinal(ByteBuffer.allocate(8).putLong(passo).array());
            int inizio = hash[hash.length - 1] & 0x0f;
            int numero = ByteBuffer.wrap(hash, inizio, 4).getInt() & 0x7fffffff;
            return "%06d".formatted(numero % 1_000_000);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Errore nel calcolo del codice", e);
        }
    }

    // Il passo a cui il codice corrisponde, tollerando un orologio sfasato di 30 secondi.
    static OptionalLong passoValido(byte[] segreto, String ricevuto, long adessoSecondi) {
        long adesso = adessoSecondi / PASSO_SECONDI;
        for (long passo = adesso - 1; passo <= adesso + 1; passo++) {
            if (MessageDigest.isEqual(codice(segreto, passo).getBytes(StandardCharsets.US_ASCII),
                    ricevuto.getBytes(StandardCharsets.US_ASCII))) {
                return OptionalLong.of(passo);
            }
        }
        return OptionalLong.empty();
    }
}
