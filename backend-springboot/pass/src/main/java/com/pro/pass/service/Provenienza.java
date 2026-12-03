package com.pro.pass.service;

import jakarta.servlet.http.HttpServletRequest;

// Da dove arriva una richiesta, in poche parole leggibili. Non si conserva l'intero User-Agent.
final class Provenienza {

    private Provenienza() {
    }

    static String browser(HttpServletRequest richiesta) {
        String agente = richiesta.getHeader("User-Agent");
        if (agente == null) {
            return "Sconosciuto";
        }
        String nome = agente.contains("Edg/") ? "Edge"
                : agente.contains("Firefox/") ? "Firefox"
                : agente.contains("Chrome/") ? "Chrome"
                : agente.contains("Safari/") ? "Safari"
                : "Altro browser";
        String sistema = agente.contains("iPhone") || agente.contains("iPad") ? "iOS"
                : agente.contains("Android") ? "Android"
                : agente.contains("Mac OS") ? "macOS"
                : agente.contains("Windows") ? "Windows"
                : agente.contains("Linux") ? "Linux"
                : "";
        return sistema.isEmpty() ? nome : nome + " su " + sistema;
    }

    static String ip(HttpServletRequest richiesta) {
        String ip = richiesta.getRemoteAddr();
        return ip == null ? "" : ip.substring(0, Math.min(ip.length(), 64));
    }
}
