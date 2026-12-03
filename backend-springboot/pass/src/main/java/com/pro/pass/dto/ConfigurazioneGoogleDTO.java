package com.pro.pass.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

// L'ID client OAuth è pubblico per natura (il browser lo manda a Google): non è un segreto.
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ConfigurazioneGoogleDTO {
    private String clientId;    // null = collegamento diretto a Google Fogli non configurato
}
