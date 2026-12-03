package com.pro.pass.dto;

public record DisattivaTotpDTO(String password, String codice) {
    @Override
    public String toString() {
        return "DisattivaTotpDTO[riservato]";
    }
}
