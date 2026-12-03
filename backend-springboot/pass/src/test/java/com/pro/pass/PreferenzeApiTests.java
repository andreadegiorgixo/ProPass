package com.pro.pass;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.pro.pass.dto.Sigillo;
import com.pro.pass.service.AccountService;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = "app.encryption.key=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")
@AutoConfigureMockMvc
class PreferenzeApiTests {

	@Autowired MockMvc mvc;
	@Autowired AccountService accountService;

	@Test
	void salvaERileggeLePreferenzeSoloDelProprioAccount() throws Exception {
		Long mario = creaAccount();
		Long altro = creaAccount();
		Sigillo ultimo = Finti.sigillo();

		mvc.perform(salva(mario, "impostazioni", Finti.sigillo())).andExpect(status().isOk());
		mvc.perform(salva(mario, "impostazioni", ultimo)).andExpect(status().isOk());
		mvc.perform(salva(mario, "violazioni", new Sigillo(Finti.casuale(12), Finti.casuale(200_000))))
				.andExpect(status().isOk());

		mvc.perform(come(get("/api/account/me/preferenze"), mario))
				.andExpect(jsonPath("$.impostazioni.iv").value(ultimo.iv()))
				.andExpect(jsonPath("$.impostazioni.ct").value(ultimo.ct()))
				.andExpect(jsonPath("$.violazioni.ct").exists());
		mvc.perform(come(get("/api/account/me/preferenze"), altro)).andExpect(jsonPath("$.impostazioni").doesNotExist());

		accountService.deleteAccountById(mario);
	}

	@Test
	void rifiutaTipiSconosciutiTestoInChiaroEBlocchiEnormi() throws Exception {
		Long mario = creaAccount();

		mvc.perform(salva(mario, "altro", Finti.sigillo())).andExpect(status().isBadRequest());
		mvc.perform(come(put("/api/account/me/preferenze/regole"), mario).contentType(MediaType.APPLICATION_JSON)
				.content("{\"theme\":\"dark\"}")).andExpect(status().isBadRequest());
		mvc.perform(salva(mario, "regole", new Sigillo(Finti.casuale(12), "A".repeat(1_000_004))))
				.andExpect(status().isBadRequest());
	}

	private Long creaAccount() {
		return accountService.createAccountDTO(Finti.registrazione()).getId();
	}

	private MockHttpServletRequestBuilder salva(Long account, String tipo, Sigillo valore) {
		return come(put("/api/account/me/preferenze/" + tipo), account).contentType(MediaType.APPLICATION_JSON)
				.content(Finti.json(valore));
	}

	private MockHttpServletRequestBuilder come(MockHttpServletRequestBuilder richiesta, Long account) {
		return richiesta.with(authentication(UsernamePasswordAuthenticationToken.authenticated(account, null, List.of())))
				.with(csrf());
	}
}
