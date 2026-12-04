package com.pro.pass.config;

import java.net.URI;
import java.util.ArrayList;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

// In produzione un'impostazione mancante o sbagliata deve fermare l'avvio, non emergere dagli utenti.
@Component
@Profile ("prod")
public class ControlloProduzione {

    public ControlloProduzione(ImpostazioniApp app, @Value ("${spring.datasource.url}") String database,
            @Value ("${spring.mail.host:}") String smtp) {
        List<String> problemi = problemi(app, database, smtp);
        if (!problemi.isEmpty()) {
            throw new IllegalStateException("Configurazione di produzione incompleta: " + String.join("; ", problemi));
        }
    }

    static List<String> problemi(ImpostazioniApp app, String database, String smtp) {
        List<String> problemi = new ArrayList<>();
        URI url = URI.create(app.url());
        boolean locale = "localhost".equals(url.getHost());
        if (url.getHost() == null || !("https".equals(url.getScheme()) || locale)) {
            problemi.add("APP_URL deve essere l'indirizzo pubblico con https");
        }
        if (app.url().endsWith("/")) {
            problemi.add("APP_URL va scritto senza la barra finale");
        }
        if (!database.matches(".*[?&]sslMode=(REQUIRED|VERIFY_CA|VERIFY_IDENTITY)(&.*)?")) {
            problemi.add("DB_URL deve cifrare la connessione: sslMode=REQUIRED, VERIFY_CA o VERIFY_IDENTITY");
        }
        if (smtp.isBlank()) {
            problemi.add("manca SMTP_HOST");
        }
        if (!app.email().verifica() || app.email().mittente().isBlank()) {
            problemi.add("la verifica dell'email è obbligatoria e serve APP_EMAIL_MITTENTE");
        }
        if (app.titolare().nome().isBlank() || app.titolare().contatto().isBlank()) {
            problemi.add("mancano APP_TITOLARE e APP_CONTATTO per l'informativa sulla privacy");
        }
        return problemi;
    }
}
