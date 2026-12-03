package com.pro.pass.dto;

import java.util.List;
import java.util.Map;

public record ConversioneDTO(String passwordAttuale, String password, String sale, Kdf kdf, Sigillo chiaveVault, String chiaveRecupero,
        Sigillo chiaveVaultRecupero, List<VoceConvertitaDTO> voci, Map<String, Sigillo> preferenze) {
    // A livello DEBUG Spring scrive i corpi letti: chiavi e contenuti non devono finirci.
    @Override
    public String toString() {
        return "ConversioneDTO[riservato]";
    }
}
