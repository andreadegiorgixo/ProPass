package com.pro.pass.dto;

public record IniziaRecuperoDTO(String email, String chiaveRecupero) {
    // A livello DEBUG Spring scrive i corpi letti: chiavi e contenuti non devono finirci.
    @Override
    public String toString() {
        return "IniziaRecuperoDTO[riservato]";
    }
}
