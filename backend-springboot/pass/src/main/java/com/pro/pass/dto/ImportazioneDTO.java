package com.pro.pass.dto;

import java.util.List;

public record ImportazioneDTO(List<NuovaVoceDTO> nuove, List<ModificaVoceDTO> aggiornate) {
}
