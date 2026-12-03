package com.pro.pass.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

// Solo per la conversione: i dati di un account non ancora convertito, da cifrare nel browser.
public record VoceChiaraDTO(Long id, long versione, String nomePassword, String password, String link, String username, String note,
        LocalDate creazionePassword, Instant eliminataIl, boolean preferita, String cartella, List<String> etichette,
        boolean dueFattori, LocalDate passwordCambiataIl, List<PrecedenteDTO> storico) {
    // A livello DEBUG Spring scrive i corpi letti: chiavi e contenuti non devono finirci.
    @Override
    public String toString() {
        return "VoceChiaraDTO[riservato]";
    }
}
