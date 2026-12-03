package com.pro.pass;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

// Un solo servizio per frontend e API: cosa si vede senza accesso e con quali intestazioni.
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = { "app.encryption.key=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
		"app.titolare.nome=Titolare di prova", "app.titolare.contatto=privacy@example.com" })
@AutoConfigureMockMvc
class SitoPubblicoTests {

	@Autowired MockMvc mvc;

	@Test
	void lePagineSonoPubblicheEPortanoLeIntestazioniDiSicurezza() throws Exception {
		mvc.perform(get("/privacy").secure(true))
				.andExpect(status().isOk())
				.andExpect(content().string(containsString("pagina di prova")))
				.andExpect(header().string("Content-Security-Policy", containsString("default-src 'none'")))
				.andExpect(header().string("Content-Security-Policy", containsString("frame-ancestors 'none'")))
				.andExpect(header().string("Strict-Transport-Security", containsString("max-age=31536000")))
				.andExpect(header().string("Referrer-Policy", "no-referrer"))
				.andExpect(header().string("X-Content-Type-Options", "nosniff"))
				.andExpect(header().string("X-Frame-Options", "DENY"))
				.andExpect(header().string("Cache-Control", "no-cache"))
				// Le pagine non portano cookie: si possono tenere in cache.
				.andExpect(cookie().doesNotExist("XSRF-TOKEN"));
		mvc.perform(get("/")).andExpect(status().isOk()).andExpect(forwardedUrl("index.html"));
	}

	@Test
	void unFileCheMancaNonDiventaLaPagina() throws Exception {
		mvc.perform(get("/chunk-inesistente.js")).andExpect(status().isNotFound());
	}

	@Test
	void leInformazioniPubblicheNonRichiedonoAccesso() throws Exception {
		mvc.perform(get("/api/info"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.titolare").value("Titolare di prova"))
				.andExpect(jsonPath("$.registrazioniAperte").value(true));
	}

	@Test
	void ilRestoDelleApiEDellaGestioneEChiuso() throws Exception {
		mvc.perform(get("/api/password")).andExpect(status().isUnauthorized());
		mvc.perform(get("/api/inesistente")).andExpect(status().isUnauthorized());
		mvc.perform(get("/actuator/health/liveness")).andExpect(status().isOk());
		mvc.perform(get("/actuator/env")).andExpect(status().isUnauthorized());
		mvc.perform(get("/actuator/env").with(user("chiunque"))).andExpect(status().isForbidden());
		// La documentazione delle API è spenta, anche per chi ha fatto l'accesso: l'indirizzo risponde
		// con la pagina del sito, come qualsiasi altro che non esiste.
		mvc.perform(get("/v3/api-docs").with(user("chiunque")))
				.andExpect(content().string(containsString("pagina di prova")));
		mvc.perform(get("/swagger-ui.html").with(user("chiunque"))).andExpect(status().isNotFound());
	}
}
