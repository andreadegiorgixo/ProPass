package com.pro.pass.config;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.pro.pass.service.Freno;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;

// Primo sbarramento sulle API, prima di ogni altro lavoro: quante richieste da uno stesso indirizzo
// e quanto grandi.
@Component
@Order (-102)
@RequiredArgsConstructor
public class FiltroRichieste extends OncePerRequestFilter {

    /** Senza sessione bastano pochi dati (email e chiavi). */
    static final long MAX_SENZA_SESSIONE = 16 * 1024;
    /** Con la sessione l'invio più grande è un'importazione. */
    static final long MAX_CON_SESSIONE = 8 * 1024 * 1024;

    private final Freno freno;

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !percorso(request).startsWith(WebConfig.API + "/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (!freno.consenti(Freno.Tipo.RICHIESTE_IP, Freno.indirizzo(request.getRemoteAddr()))) {
            rifiuta(response, HttpStatus.TOO_MANY_REQUESTS, "Troppe richieste. Riprova tra poco.");
            return;
        }
        String tipo = request.getContentType();
        // I file caricati hanno i loro limiti (spring.servlet.multipart.*).
        boolean multipart = tipo != null && tipo.startsWith(MediaType.MULTIPART_FORM_DATA_VALUE);
        if (!multipart) {
            // Senza lunghezza dichiarata non si può dire quanto arriverà: il browser la dichiara sempre.
            if (request.getHeader("Transfer-Encoding") != null) {
                rifiuta(response, HttpStatus.LENGTH_REQUIRED, "Richiesta non valida");
                return;
            }
            long massimo = SecurityConfig.SENZA_SESSIONE.contains(percorso(request))
                    ? MAX_SENZA_SESSIONE
                    : MAX_CON_SESSIONE;
            if (request.getContentLengthLong() > massimo) {
                rifiuta(response, HttpStatus.CONTENT_TOO_LARGE, "La richiesta è troppo grande");
                return;
            }
        }
        chain.doFilter(request, response);
    }

    static String percorso(HttpServletRequest request) {
        return request.getRequestURI().substring(request.getContextPath().length());
    }

    static void rifiuta(HttpServletResponse response, HttpStatus stato, String motivo) throws IOException {
        response.setStatus(stato.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write("{\"status\":" + stato.value() + ",\"detail\":\"" + motivo + "\"}");
    }
}
