package com.pro.pass.dto;

// password e passwordAttuale sono chiavi di accesso ricavate nel browser, non le password digitate.
public record CredenzialiDTO(String passwordAttuale, String password, String sale, Kdf kdf, Sigillo chiaveVault) {
    // A livello DEBUG Spring scrive i corpi letti: chiavi e contenuti non devono finirci.
    @Override
    public String toString() {
        return "CredenzialiDTO[riservato]";
    }
}
