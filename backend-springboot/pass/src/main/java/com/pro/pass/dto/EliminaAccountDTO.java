package com.pro.pass.dto;

public record EliminaAccountDTO(String password, String conferma) {
    @Override
    public String toString() {
        return "EliminaAccountDTO[riservato]";
    }
}
