package com.pro.pass.dto;

public record CompletaRecuperoDTO(String email, String chiaveRecupero, String codice, String password, String sale, Kdf kdf,
        Sigillo chiaveVault, String nuovaChiaveRecupero, Sigillo chiaveVaultRecupero) {
    // A livello DEBUG Spring scrive i corpi letti: chiavi e contenuti non devono finirci.
    @Override
    public String toString() {
        return "CompletaRecuperoDTO[riservato]";
    }
}
