package com.pro.pass.dto;

public record PreparazioneTotpDTO(String segreto, String uri) {
    @Override
    public String toString() {
        return "PreparazioneTotpDTO[riservato]";
    }
}
