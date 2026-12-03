package com.pro.pass.config;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

// Ciò che cambia da un'installazione all'altra. I valori arrivano da application*.properties e
// dalle variabili d'ambiente: nel codice non c'è nulla di personale.
@ConfigurationProperties ("app")
public record ImpostazioniApp(
        // Indirizzo pubblico, usato nei link delle email: non si ricava mai dalla richiesta.
        @DefaultValue ("http://localhost:3000") String url,
        @DefaultValue Email email,
        @DefaultValue ("true") boolean registrazioniAperte,
        @DefaultValue Titolare titolare,
        @DefaultValue Limiti limiti) {

    public record Email(
            // true: un account vale solo dopo aver confermato l'indirizzo.
            @DefaultValue ("false") boolean verifica,
            @DefaultValue ("") String mittente) {
    }

    // Chi gestisce il servizio: compare nell'informativa sulla privacy.
    public record Titolare(
            @DefaultValue ("") String nome,
            @DefaultValue ("") String contatto,
            @DefaultValue ("") String indirizzo) {
    }

    public record Limiti(
            @DefaultValue ("30") int accessiPerIp,
            @DefaultValue ("60") int preloginPerIp,
            @DefaultValue ("20") int recuperiPerIp,
            @DefaultValue ("5") int registrazioniPerIp,
            @DefaultValue ("10") int reinviiPerIp,
            @DefaultValue ("4") int emailPerDestinatario,
            @DefaultValue ("600") int richiestePerIp,
            @DefaultValue ("5000") int vociPerAccount,
            @DefaultValue ("20000000") long caratteriPerAccount,
            @DefaultValue ("20") int sessioniPerAccount,
            @DefaultValue ("12h") Duration durataSessione) {
    }
}
