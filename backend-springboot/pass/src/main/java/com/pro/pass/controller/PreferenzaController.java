package com.pro.pass.controller;

import java.util.Map;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.pro.pass.dto.Sigillo;
import com.pro.pass.service.PreferenzaService;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping ("/account/me/preferenze")
@RequiredArgsConstructor
public class PreferenzaController {

    private final PreferenzaService preferenzaService;

    @GetMapping
    public Map<String, Sigillo> leggi(@AuthenticationPrincipal Long accountId) {
        return preferenzaService.leggi(accountId);
    }

    @PutMapping ("/{tipo}")
    public void salva(@AuthenticationPrincipal Long accountId, @PathVariable String tipo,
            @RequestBody Sigillo valore) {
        preferenzaService.salva(accountId, tipo, valore);
    }
}
