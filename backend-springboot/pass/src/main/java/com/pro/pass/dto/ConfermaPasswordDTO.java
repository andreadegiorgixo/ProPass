package com.pro.pass.dto;

import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.ToString;

// La password dell'account, richiesta di nuovo prima di esportare il vault.
@Data
@NoArgsConstructor
public class ConfermaPasswordDTO {
    @ToString.Exclude
    private String password;
}
