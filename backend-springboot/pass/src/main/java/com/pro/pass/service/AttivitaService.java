package com.pro.pass.service;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

import org.springframework.data.domain.Limit;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.pro.pass.dto.AttivitaDTO;
import com.pro.pass.entity.Attivita;
import com.pro.pass.entity.TipoAttivita;
import com.pro.pass.repository.AttivitaRepository;

import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional
public class AttivitaService {

    public static final Duration CONSERVAZIONE = Duration.ofDays(180);
    private static final int MAX_RIGHE = 200;

    private final AttivitaRepository attivitaRepository;

    public void registra(Long accountId, TipoAttivita tipo, HttpServletRequest richiesta) {
        registra(accountId, tipo, null, richiesta);
    }

    public void registra(Long accountId, TipoAttivita tipo, Long riferimento, HttpServletRequest richiesta) {
        attivitaRepository.save(new Attivita(accountId, tipo, riferimento, Instant.now(),
                Provenienza.browser(richiesta), Provenienza.ip(richiesta)));
    }

    @Transactional (readOnly = true)
    public List<AttivitaDTO> ultime(Long accountId) {
        return attivitaRepository.findByAccountIdOrderByQuandoDescIdDesc(accountId, Limit.of(MAX_RIGHE)).stream()
                .map(a -> new AttivitaDTO(a.getId(), a.getTipo(), a.getRiferimento(), a.getQuando(), a.getBrowser(),
                        a.getIp()))
                .toList();
    }

    @Scheduled (initialDelayString = "PT30S", fixedDelayString = "PT12H")
    public void eliminaVecchie() {
        attivitaRepository.cancellaPrimaDi(Instant.now().minus(CONSERVAZIONE));
    }
}
