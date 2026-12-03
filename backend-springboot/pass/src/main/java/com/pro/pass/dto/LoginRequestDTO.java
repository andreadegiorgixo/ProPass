package com.pro.pass.dto;

import lombok.Data;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;

@Getter
@Setter
@NoArgsConstructor
@Data
public class LoginRequestDTO {
    private String email;
    @ToString.Exclude
    private String password;
    // Solo con la verifica in due passaggi: codice dell'app o di riserva.
    @ToString.Exclude
    private String codice;
    // Solo al primo accesso: il token del link spedito per confermare l'email.
    @ToString.Exclude
    private String tokenVerifica;
}
