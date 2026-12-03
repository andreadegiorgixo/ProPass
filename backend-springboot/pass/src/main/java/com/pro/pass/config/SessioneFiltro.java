package com.pro.pass.config;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Set;

import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.pro.pass.service.SessioneRegistro;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;

// Segna quando ogni sessione è stata usata l'ultima volta e scarta quelle che il registro non conosce.
// Gira prima di Spring Security (che ha ordine -100): una sessione scartata risulta anonima.
@Component
@Order (-101)
@RequiredArgsConstructor
public class SessioneFiltro extends OncePerRequestFilter {

    private final SessioneRegistro sessioneRegistro;

    // Da bloccati si può solo sapere chi si è (con la propria foto), sbloccare, rientrare o uscire.
    private static final Set<String> DA_BLOCCATA = Set.of(
            "GET /account/me", "GET /account/me/avatar/immagine",
            "GET /auth/chiave", "POST /auth/sblocca", "POST /auth/blocca", "POST /auth/logout",
            "POST /auth/prelogin", "POST /auth/login", "POST /auth/recupero/inizia", "POST /auth/recupero/completa");

    private static boolean permessaDaBloccata(HttpServletRequest request) {
        String percorso = request.getRequestURI().substring(request.getContextPath().length());
        return DA_BLOCCATA.contains(request.getMethod() + " " + percorso);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        HttpSession sessione = request.getSession(false);
        if (sessione != null && !sessioneRegistro.tocca(sessione)) {
            sessione.invalidate();
        } else if (sessione != null && sessioneRegistro.bloccata(sessione) && !permessaDaBloccata(request)) {
            response.setStatus(HttpStatus.LOCKED.value());
            response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
            response.setCharacterEncoding(StandardCharsets.UTF_8.name());
            response.getWriter().write("{\"status\":423,\"detail\":\"ProPass è bloccato\"}");
            return;
        }
        chain.doFilter(request, response);
    }
}
