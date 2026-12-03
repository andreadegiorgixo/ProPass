package com.pro.pass;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import com.pro.pass.service.AccountService;

// I limiti contro gli abusi, qui tenuti bassi. Ogni prova usa un indirizzo di provenienza suo.
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = { "app.encryption.key=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
		"app.limiti.registrazioni-per-ip=2", "app.limiti.accessi-per-ip=3", "app.limiti.prelogin-per-ip=2",
		"app.limiti.voci-per-account=2" })
@AutoConfigureMockMvc
class LimitiApiTests {

	@Autowired MockMvc mvc;
	@Autowired AccountService accountService;

	@Test
	void unIndirizzoNonRegistraAccountAVolonta() throws Exception {
		registra("203.0.113.1").andExpect(status().isOk());
		registra("203.0.113.1").andExpect(status().isOk());
		registra("203.0.113.1").andExpect(status().isTooManyRequests());
		registra("203.0.113.2").andExpect(status().isOk());
	}

	@Test
	void provareEmailDiverseNonAggiraIlLimiteSugliAccessi() throws Exception {
		for (int i = 0; i < 3; i++) {
			login("203.0.113.3", UUID.randomUUID() + "@example.com").andExpect(status().isUnauthorized());
		}
		login("203.0.113.3", UUID.randomUUID() + "@example.com").andExpect(status().isTooManyRequests());
	}

	@Test
	void conIPv6ContaLaReteENonIlSingoloIndirizzo() throws Exception {
		prelogin("2001:db8:1:1::1").andExpect(status().isOk());
		prelogin("2001:db8:1:1::2").andExpect(status().isOk());
		prelogin("2001:db8:1:1::3").andExpect(status().isTooManyRequests());
		prelogin("2001:db8:1:2::1").andExpect(status().isOk());
	}

	@Test
	void senzaSessioneLeRichiesteGrandiSonoRifiutate() throws Exception {
		mvc.perform(post("/api/auth/login").with(da("203.0.113.4")).contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"" + "a".repeat(20_000) + "\"}"))
				.andExpect(status().isContentTooLarge());
	}

	@Test
	void unAccountNonPuoRiempireIlDatabase() throws Exception {
		Long id = accountService.createAccountDTO(Finti.registrazione()).getId();
		crea(id).andExpect(status().isOk());
		crea(id).andExpect(status().isOk());
		crea(id).andExpect(status().isBadRequest());
	}

	private static RequestPostProcessor da(String ip) {
		return richiesta -> {
			richiesta.setRemoteAddr(ip);
			return richiesta;
		};
	}

	private ResultActions registra(String ip) throws Exception {
		return mvc.perform(post("/api/account").with(da(ip)).contentType(MediaType.APPLICATION_JSON)
				.content(Finti.json(Finti.registrazione())));
	}

	private ResultActions login(String ip, String email) throws Exception {
		return mvc.perform(post("/api/auth/login").with(da(ip)).contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"" + email + "\",\"password\":\"x\"}"));
	}

	private ResultActions prelogin(String ip) throws Exception {
		return mvc.perform(post("/api/auth/prelogin").with(da(ip)).contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"qualcuno@example.com\"}"));
	}

	private ResultActions crea(Long id) throws Exception {
		return mvc.perform(post("/api/password")
				.with(authentication(UsernamePasswordAuthenticationToken.authenticated(id, null, List.of())))
				.with(csrf()).contentType(MediaType.APPLICATION_JSON).content(Finti.json(Finti.voce())));
	}
}
