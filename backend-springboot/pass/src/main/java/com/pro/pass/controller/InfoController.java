package com.pro.pass.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.pro.pass.config.ImpostazioniApp;
import com.pro.pass.dto.InfoDTO;
import com.pro.pass.service.RegistrazioneService;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping ("/info")
@RequiredArgsConstructor
public class InfoController {

    private final ImpostazioniApp app;

    @GetMapping
    public InfoDTO info() {
        return new InfoDTO(app.registrazioniAperte(), app.email().verifica(), app.titolare().nome(),
                app.titolare().contatto(), app.titolare().indirizzo(), RegistrazioneService.VERSIONE_TERMINI);
    }
}
