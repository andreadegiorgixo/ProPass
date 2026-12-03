package com.pro.pass.dto;

public record ChiaveVaultDTO(String sale, Kdf kdf, Sigillo chiaveVault) {
    // A livello DEBUG Spring scrive i corpi letti: chiavi e contenuti non devono finirci.
    @Override
    public String toString() {
        return "ChiaveVaultDTO[riservato]";
    }
}
