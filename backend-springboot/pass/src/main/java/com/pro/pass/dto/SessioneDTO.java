package com.pro.pass.dto;

import java.time.Instant;

/** L'id è un identificativo a parte: quello vero della sessione non esce mai dal cookie. */
public record SessioneDTO(String id, Instant creata, Instant ultimoUso, String browser, String ip, boolean corrente) {
}
