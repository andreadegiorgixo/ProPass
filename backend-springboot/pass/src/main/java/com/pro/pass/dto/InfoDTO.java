package com.pro.pass.dto;

// Ciò che il frontend deve sapere prima dell'accesso, compresi i dati del titolare per l'informativa.
public record InfoDTO(boolean registrazioniAperte, boolean verificaEmail, String titolare, String contatto,
        String indirizzo, String versioneTermini) {
}
