package com.pro.pass.dto;

import java.util.List;
import java.util.Map;

public record DatiDaConvertireDTO(List<VoceChiaraDTO> voci, Map<String, Object> preferenze) {
    // A livello DEBUG Spring scrive i corpi letti: chiavi e contenuti non devono finirci.
    @Override
    public String toString() {
        return "DatiDaConvertireDTO[riservato]";
    }
}
