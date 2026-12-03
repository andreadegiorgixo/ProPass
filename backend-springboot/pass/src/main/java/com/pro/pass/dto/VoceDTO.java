package com.pro.pass.dto;

import java.time.Instant;
import java.time.LocalDate;

// Una voce del vault come la conosce il server: un blocco chiuso e poche informazioni di servizio.
public record VoceDTO(Long id, String uid, Sigillo dati, LocalDate creazionePassword, Instant eliminataIl, long versione) {
}
