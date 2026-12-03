package com.pro.pass.service;

import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Iterator;
import java.util.Set;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.MemoryCacheImageInputStream;

import org.springframework.stereotype.Component;

import com.pro.pass.exception.AvatarException.ImmagineNonValidaException;

// Non ci si fida del file ricevuto (nome ed estensione si falsificano): lo si decodifica davvero
// e si salva un PNG NUOVO, quadrato e piccolo. Così spariscono metadati (es. posizione GPS) e
// qualunque contenuto nascosto nel file originale.
@Component
public class ElaboratoreImmagine {

    static final int LATO_MASSIMO_SALVATO = 512;
    static final int LATO_MASSIMO_ACCETTATO = 2048;
    // Più stretto del limite globale dei caricamenti (application.properties), pensato per altri file.
    static final int PESO_MASSIMO = 1024 * 1024;

    private static final Set<String> FORMATI_ACCETTATI = Set.of("png", "jpeg");

    private static final String FORMATO_NON_VALIDO = "Il file non è un'immagine PNG o JPEG valida";

    public byte[] normalizza(byte[] originale) {
        if (originale == null || originale.length == 0) {
            throw new ImmagineNonValidaException("Nessuna immagine ricevuta");
        }
        if (originale.length > PESO_MASSIMO) {
            throw new ImmagineNonValidaException("L'immagine è troppo grande (massimo 1 MB)");
        }
        return scriviPng(ritagliaQuadrata(leggi(originale)));
    }

    private BufferedImage leggi(byte[] originale) {
        try (ImageInputStream input = new MemoryCacheImageInputStream(new ByteArrayInputStream(originale))) {
            Iterator<ImageReader> lettori = ImageIO.getImageReaders(input);
            if (!lettori.hasNext()) {
                throw new ImmagineNonValidaException(FORMATO_NON_VALIDO);
            }

            ImageReader lettore = lettori.next();
            try {
                if (!FORMATI_ACCETTATI.contains(lettore.getFormatName().toLowerCase(java.util.Locale.ROOT))) {
                    throw new ImmagineNonValidaException(FORMATO_NON_VALIDO);
                }
                lettore.setInput(input, true, true);
                // Le dimensioni si leggono dall'intestazione, PRIMA di decodificare: un file di pochi KB
                // può dichiarare milioni di pixel e riempire la memoria ("decompression bomb").
                if (lettore.getWidth(0) > LATO_MASSIMO_ACCETTATO || lettore.getHeight(0) > LATO_MASSIMO_ACCETTATO) {
                    throw new ImmagineNonValidaException(
                            "L'immagine supera i " + LATO_MASSIMO_ACCETTATO + " pixel per lato");
                }
                return lettore.read(0);
            } finally {
                lettore.dispose();
            }
        } catch (ImmagineNonValidaException e) {
            throw e;
        } catch (IOException | RuntimeException e) {
            // I decoder lanciano anche eccezioni non controllate sui file corrotti.
            throw new ImmagineNonValidaException(FORMATO_NON_VALIDO);
        }
    }

    // Ritaglio centrale quadrato, rimpicciolito se serve (mai ingrandito). La trasparenza resta.
    private BufferedImage ritagliaQuadrata(BufferedImage sorgente) {
        int lato = Math.min(sorgente.getWidth(), sorgente.getHeight());
        int latoFinale = Math.min(lato, LATO_MASSIMO_SALVATO);
        int x = (sorgente.getWidth() - lato) / 2;
        int y = (sorgente.getHeight() - lato) / 2;

        BufferedImage risultato = new BufferedImage(latoFinale, latoFinale, BufferedImage.TYPE_INT_ARGB);
        Graphics2D grafica = risultato.createGraphics();
        try {
            grafica.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            grafica.drawImage(sorgente, 0, 0, latoFinale, latoFinale, x, y, x + lato, y + lato, null);
        } finally {
            grafica.dispose();
        }
        return risultato;
    }

    private byte[] scriviPng(BufferedImage immagine) {
        try (ByteArrayOutputStream uscita = new ByteArrayOutputStream()) {
            ImageIO.write(immagine, "png", uscita);
            return uscita.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Errore nel salvataggio dell'immagine", e);
        }
    }
}
