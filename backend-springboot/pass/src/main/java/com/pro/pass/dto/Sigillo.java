package com.pro.pass.dto;

// Un blocco cifrato nel browser con AES-256-GCM: IV e testo cifrato in base64. Il server non può aprirlo.
public record Sigillo(String iv, String ct) {
    @Override
    public String toString() {
        return "Sigillo[riservato]";
    }
}
