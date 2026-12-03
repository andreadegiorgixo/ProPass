package com.pro.pass.dto;

public record TokenDTO(String token) {
    @Override
    public String toString() {
        return "TokenDTO[riservato]";
    }
}
