package com.pro.pass.config;

import java.time.Duration;
import java.util.List;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.header.writers.CrossOriginOpenerPolicyHeaderWriter.CrossOriginOpenerPolicy;
import org.springframework.security.web.header.writers.CrossOriginResourcePolicyHeaderWriter.CrossOriginResourcePolicy;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;

import jakarta.servlet.DispatcherType;

@Configuration
public class SecurityConfig {

    /** Le sole richieste alle API che si possono fare (in POST) senza aver già fatto l'accesso. */
    static final List<String> SENZA_SESSIONE = List.of(
            "/api/account", "/api/auth/prelogin", "/api/auth/login", "/api/auth/recupero/inizia",
            "/api/auth/recupero/completa", "/api/auth/verifica/reinvia");

    // Il browser esegue e contatta solo ciò che è elencato qui. È la difesa principale contro uno
    // script iniettato, che potrebbe leggere la password principale mentre viene digitata.
    // wasm-unsafe-eval: Argon2id è in WebAssembly. Pwned Passwords: l'unico servizio esterno.
    private static final String POLITICA_CONTENUTI = String.join("; ",
            "default-src 'none'",
            "script-src 'self' 'wasm-unsafe-eval'",
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: blob:",
            "font-src 'self'",
            "connect-src 'self' https://api.pwnedpasswords.com",
            "worker-src 'self' blob:",
            "manifest-src 'self'",
            "base-uri 'self'",
            "form-action 'self'",
            "frame-ancestors 'none'",
            "object-src 'none'");

    // ---------------------- HASH DELLE PASSWORD (ARGON2ID) ----------------------

    @Bean
    public PasswordEncoder passwordEncoder() {
        return Argon2PasswordEncoder.defaultsForSpringSecurity_v5_8();
    }

    // ---------------------- REGOLE DI ACCESSO ----------------------

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        CookieCsrfTokenRepository cookieCsrf = CookieCsrfTokenRepository.withHttpOnlyFalse();
        cookieCsrf.setCookieCustomizer(cookie -> cookie.sameSite("Strict"));

        http
            // CSRF con cookie XSRF-TOKEN leggibile da Angular, che lo rimanda nell'header X-XSRF-TOKEN.
            // Registrazione, accesso e recupero sono esclusi: in quel momento non c'è ancora una sessione.
            .csrf(csrf -> csrf
                .csrfTokenRepository(cookieCsrf)
                .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler())
                .ignoringRequestMatchers(SENZA_SESSIONE.stream()
                        .map(percorso -> PathPatternRequestMatcher.withDefaults().matcher(HttpMethod.POST, percorso))
                        .toArray(PathPatternRequestMatcher[]::new)))
            .addFilterAfter(new CsrfCookieFilter(), CsrfFilter.class)
            // Nessun CORS: frontend e API hanno la stessa origine, altre origini non sono ammesse.
            .authorizeHttpRequests(auth -> auth
                .dispatcherTypeMatchers(DispatcherType.ERROR, DispatcherType.FORWARD).permitAll()
                .requestMatchers(HttpMethod.POST, SENZA_SESSIONE.toArray(String[]::new)).permitAll()
                .requestMatchers(HttpMethod.GET, "/api/info").permitAll()
                .requestMatchers("/api/**").authenticated()
                .requestMatchers(HttpMethod.GET, "/actuator/health", "/actuator/health/**").permitAll()
                .requestMatchers("/actuator/**").denyAll()
                .requestMatchers("/swagger-ui/**", "/swagger-ui.html", "/v3/api-docs/**").authenticated()
                // Il resto è il frontend: file pubblici.
                .requestMatchers(HttpMethod.GET, "/**").permitAll()
                .requestMatchers(HttpMethod.HEAD, "/**").permitAll()
                .anyRequest().denyAll())
            .headers(headers -> headers
                .contentSecurityPolicy(csp -> csp.policyDirectives(POLITICA_CONTENUTI))
                .httpStrictTransportSecurity(hsts -> hsts
                        .maxAgeInSeconds(Duration.ofDays(365).toSeconds())
                        .includeSubDomains(true))
                .referrerPolicy(referrer -> referrer.policy(ReferrerPolicy.NO_REFERRER))
                .crossOriginOpenerPolicy(coop -> coop.policy(CrossOriginOpenerPolicy.SAME_ORIGIN))
                .crossOriginResourcePolicy(corp -> corp.policy(CrossOriginResourcePolicy.SAME_ORIGIN))
                .permissionsPolicyHeader(permessi -> permessi
                        .policy("camera=(), microphone=(), geolocation=(), payment=(), usb=()")))
            // API REST: niente popup di Basic Auth né pagina di login HTML, solo 401 pulito.
            .httpBasic(AbstractHttpConfigurer::disable)
            .formLogin(AbstractHttpConfigurer::disable)
            .requestCache(AbstractHttpConfigurer::disable)
            .exceptionHandling(e -> e.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
            .logout(logout -> logout
                .logoutUrl("/api/auth/logout")
                .logoutSuccessHandler(new HttpStatusReturningLogoutSuccessHandler(HttpStatus.OK)));

        return http.build();
    }
}
