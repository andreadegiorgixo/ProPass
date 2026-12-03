package com.pro.pass.dto;

// Ciò che serve al browser per ricavare le chiavi prima di accedere.
public record ParametriChiaveDTO(boolean cifrato, String sale, Kdf kdf) {
}
