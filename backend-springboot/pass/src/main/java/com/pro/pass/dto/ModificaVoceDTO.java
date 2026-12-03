package com.pro.pass.dto;

// versione: quella da cui si è partiti. Se nel frattempo è cambiata si riceve 409.
public record ModificaVoceDTO(Long id, Sigillo dati, Long versione) {
}
