package com.pro.pass.dto;

public record ChiaveRecuperoDTO(Sigillo chiaveVaultRecupero) {
    // A livello DEBUG Spring scrive i corpi letti: chiavi e contenuti non devono finirci.
    @Override
    public String toString() {
        return "ChiaveRecuperoDTO[riservato]";
    }
}
