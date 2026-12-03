package com.pro.pass.dto;

import lombok.Data;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;

// DTO di RICHIESTA (registrazione e modifica): contiene solo i campi che il client può decidere.
// id e creazioneAccount li gestisce il server. La password digitata non arriva mai qui.
@Getter
@Setter
@NoArgsConstructor
@Data
public class AccountRequestDTO {
    private String username;
    private String email;
    @ToString.Exclude
    private String password;
    // Serve per cambiare email o password.
    @ToString.Exclude
    private String passwordAttuale;
    // Solo in registrazione: password è la chiave di accesso ricavata nel browser, il resto sono
    // i parametri usati e la chiave del vault avvolta (con la password e con la chiave di recupero).
    private String sale;
    private Kdf kdf;
    @ToString.Exclude
    private Sigillo chiaveVault;
    @ToString.Exclude
    private String chiaveRecupero;
    @ToString.Exclude
    private Sigillo chiaveVaultRecupero;
    // Solo in registrazione: termini e informativa sulla privacy accettati.
    private boolean accettaTermini;
}
