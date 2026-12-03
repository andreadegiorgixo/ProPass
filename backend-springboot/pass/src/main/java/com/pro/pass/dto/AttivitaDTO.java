package com.pro.pass.dto;

import java.time.Instant;

import com.pro.pass.entity.TipoAttivita;

public record AttivitaDTO(Long id, TipoAttivita tipo, Long riferimento, Instant quando, String browser, String ip) {
}
