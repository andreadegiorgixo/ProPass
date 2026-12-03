package com.pro.pass.dto;

import java.time.LocalDate;

import lombok.Data;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

// DTO di RISPOSTA: non contiene mai la password, nemmeno hashata.
@Getter
@Setter
@NoArgsConstructor
@Data
public class AccountDTO {
    private Long id;
    private String username;
    private String email;
    private LocalDate creazioneAccount;
    private String avatarColore;
    // Solo la versione, mai i byte: l'account è ripetuto dentro ogni password della lista.
    private Long avatarVersione;
    // false = account da convertire alla cifratura nel browser.
    private boolean cifrato;
    // Nuovo indirizzo ancora da confermare, se c'è.
    private String emailInAttesa;
}
