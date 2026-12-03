package com.pro.pass.dto;

import java.time.Instant;

public record PrecedenteDTO(String password, Instant sostituitaIl) {
    // A livello DEBUG Spring scrive i corpi letti: chiavi e contenuti non devono finirci.
    @Override
    public String toString() {
        return "PrecedenteDTO[riservato]";
    }
}
