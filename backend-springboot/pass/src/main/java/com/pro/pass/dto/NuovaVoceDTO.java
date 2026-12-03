package com.pro.pass.dto;

// uid lo sceglie il browser: entra nei dati autenticati della cifratura prima che esista l'id.
public record NuovaVoceDTO(String uid, Sigillo dati) {
}
