package com.pro.pass;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.ByteBuffer;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.jayway.jsonpath.JsonPath;
import com.pro.pass.service.AccountService;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = "app.encryption.key=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")
@AutoConfigureMockMvc
class SicurezzaApiTests {

	// Al server arriva la chiave di accesso ricavata dalla password, non la password.
	private static final String PASSWORD = Finti.chiave(1);

	@Autowired MockMvc mvc;
	@Autowired AccountService accountService;

	private Long accountId;
	private String email;

	@BeforeEach
	void nuovoAccount() {
		email = UUID.randomUUID() + "@example.com";
		accountId = accountService.createAccountDTO(Finti.registrazione(email, PASSWORD, Finti.chiave(9))).getId();
	}

	@Test
	void cambiarePasswordOEmailRichiedeQuellaAttuale() throws Exception {
		String nuova = Finti.chiave(2);
		mvc.perform(json(put("/api/account/me"), "{\"password\":\"" + nuova + "\",\"passwordAttuale\":\"" + PASSWORD + "\"}"))
				.andExpect(status().isBadRequest());
		mvc.perform(json(put("/api/account/me"), "{\"email\":\"altra-" + email + "\",\"passwordAttuale\":\"sbagliata\"}"))
				.andExpect(status().isForbidden());
		mvc.perform(json(put("/api/account/me"), "{\"username\":\"luigi\"}")).andExpect(status().isOk());
		mvc.perform(json(put("/api/account/me"), "{\"email\":\"altra-" + email + "\",\"passwordAttuale\":\"" + PASSWORD + "\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.email").value("altra-" + email));
	}

	@Test
	void eliminareLAccountRichiedePasswordEParola() throws Exception {
		mvc.perform(json(delete("/api/account/me"), "{\"password\":\"" + PASSWORD + "\",\"conferma\":\"elimina\"}"))
				.andExpect(status().isBadRequest());
		mvc.perform(json(delete("/api/account/me"), "{\"password\":\"no\",\"conferma\":\"ELIMINA\"}"))
				.andExpect(status().isForbidden());
		mvc.perform(json(delete("/api/account/me"), "{\"password\":\"" + PASSWORD + "\",\"conferma\":\"ELIMINA\"}"))
				.andExpect(status().isOk());
		assertThat(accountService.accountExistsByEmail(email)).isFalse();
	}

	@Test
	void conLaVerificaInDuePassaggiServeIlCodiceEUnCodiceDiRiservaValeUnaVolta() throws Exception {
		mvc.perform(json(post("/api/account/me/2fa/prepara"), "{\"password\":\"sbagliata\"}")).andExpect(status().isForbidden());
		String corpo = mvc.perform(json(post("/api/account/me/2fa/prepara"), "{\"password\":\"" + PASSWORD + "\"}"))
				.andReturn().getResponse().getContentAsString();
		String segreto = JsonPath.read(corpo, "$.segreto");
		mvc.perform(json(post("/api/account/me/2fa/attiva"), "{\"codice\":\"000000x\"}")).andExpect(status().isBadRequest());
		String attivazione = mvc.perform(json(post("/api/account/me/2fa/attiva"), "{\"codice\":\"" + totp(segreto, 0) + "\"}"))
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
		List<String> riserve = JsonPath.read(attivazione, "$.codici");
		assertThat(riserve).hasSize(10).doesNotHaveDuplicates();

		accedi(PASSWORD, null, new MockHttpSession()).andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.richiedeCodice").value(true));
		// Il codice usato per attivare non vale una seconda volta; quello successivo sì.
		accedi(PASSWORD, totp(segreto, 0), new MockHttpSession()).andExpect(status().isUnauthorized());
		accedi(PASSWORD, totp(segreto, 1), new MockHttpSession()).andExpect(status().isOk());
		accedi(PASSWORD, riserve.get(0).toLowerCase(), new MockHttpSession()).andExpect(status().isOk());
		accedi(PASSWORD, riserve.get(0), new MockHttpSession()).andExpect(status().isUnauthorized());
		mvc.perform(come(get("/api/account/me/sicurezza"))).andExpect(jsonPath("$.codiciRimasti").value(9));

		mvc.perform(json(post("/api/account/me/2fa/disattiva"),
				"{\"password\":\"" + PASSWORD + "\",\"codice\":\"" + riserve.get(1) + "\"}")).andExpect(status().isOk());
		accedi(PASSWORD, null, new MockHttpSession()).andExpect(status().isOk());
	}

	@Test
	void leSessioniSiElencanoESiChiudono() throws Exception {
		MockHttpSession telefono = new MockHttpSession();
		MockHttpSession computer = new MockHttpSession();
		accedi(PASSWORD, null, telefono).andExpect(status().isOk());
		accedi(PASSWORD, null, computer).andExpect(status().isOk());

		String elenco = mvc.perform(get("/api/account/me/sessioni").session(computer)).andExpect(jsonPath("$.length()").value(2))
				.andExpect(jsonPath("$[0].corrente").value(true)).andReturn().getResponse().getContentAsString();
		String altra = JsonPath.read(elenco, "$[1].id");

		mvc.perform(delete("/api/account/me/sessioni/" + altra).session(computer).with(csrf())).andExpect(status().isOk());
		assertThat(telefono.isInvalid()).isTrue();
		mvc.perform(get("/api/account/me/sessioni").session(computer)).andExpect(jsonPath("$.length()").value(1));
		mvc.perform(delete("/api/account/me/sessioni/" + altra).session(computer).with(csrf()))
				.andExpect(status().isNotFound());
	}

	@Test
	void unaSessioneCheIlRegistroNonConoscePiuNonVale() throws Exception {
		MockHttpSession sessione = new MockHttpSession();
		accedi(PASSWORD, null, sessione).andExpect(status().isOk());
		mvc.perform(get("/api/account/me").session(sessione)).andExpect(status().isOk());

		sessione.setAttribute("propass.sessione", UUID.randomUUID().toString());
		mvc.perform(get("/api/account/me").session(sessione)).andExpect(status().isUnauthorized());
	}

	@Test
	void daBloccataLaSessioneNonLeggeNullaFinoAllaPassword() throws Exception {
		MockHttpSession sessione = new MockHttpSession();
		accedi(PASSWORD, null, sessione).andExpect(status().isOk());

		mvc.perform(post("/api/auth/blocca").session(sessione).with(csrf())).andExpect(status().isOk());
		mvc.perform(get("/api/password").session(sessione)).andExpect(status().isLocked());
		mvc.perform(delete("/api/account/me/sessioni").session(sessione).with(csrf())).andExpect(status().isLocked());
		mvc.perform(get("/api/account/me").session(sessione)).andExpect(status().isOk());

		mvc.perform(post("/api/auth/sblocca").session(sessione).with(csrf()).contentType(MediaType.APPLICATION_JSON)
				.content("{\"password\":\"sbagliata\"}")).andExpect(status().isForbidden());
		mvc.perform(get("/api/password").session(sessione)).andExpect(status().isLocked());

		mvc.perform(post("/api/auth/sblocca").session(sessione).with(csrf()).contentType(MediaType.APPLICATION_JSON)
				.content("{\"password\":\"" + PASSWORD + "\"}")).andExpect(status().isOk());
		mvc.perform(get("/api/password").session(sessione)).andExpect(status().isOk());
	}

	@Test
	void dopoTroppiTentativiLAccessoSiFermaERestaTracciaNelRegistro() throws Exception {
		for (int i = 0; i < 10; i++) {
			accedi("sbagliata", null, new MockHttpSession()).andExpect(status().isUnauthorized());
		}
		accedi(PASSWORD, null, new MockHttpSession()).andExpect(status().isTooManyRequests());
		mvc.perform(come(get("/api/account/me/attivita")))
				.andExpect(jsonPath("$.length()").value(10))
				.andExpect(jsonPath("$[0].tipo").value("ACCESSO_FALLITO"));
	}

	@Test
	void ilRegistroAnnotaLeOperazioniSulVault() throws Exception {
		mvc.perform(json(post("/api/password"), Finti.json(Finti.voce()))).andExpect(status().isOk());
		mvc.perform(come(get("/api/account/me/attivita")))
				.andExpect(jsonPath("$[0].tipo").value("PASSWORD_CREATA"))
				.andExpect(jsonPath("$[0].riferimento").isNumber());
	}

	private ResultActions accedi(String password, String codice, MockHttpSession sessione) throws Exception {
		String corpo = "{\"email\":\"" + email + "\",\"password\":\"" + password + "\""
				+ (codice == null ? "" : ",\"codice\":\"" + codice + "\"") + "}";
		return mvc.perform(post("/api/auth/login").session(sessione).contentType(MediaType.APPLICATION_JSON).content(corpo));
	}

	private MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder richiesta, String corpo) {
		return come(richiesta).contentType(MediaType.APPLICATION_JSON).content(corpo);
	}

	private MockHttpServletRequestBuilder come(MockHttpServletRequestBuilder richiesta) {
		return richiesta.with(authentication(UsernamePasswordAuthenticationToken.authenticated(accountId, null, List.of())))
				.with(csrf());
	}

	// Calcolo indipendente da quello del server. Lo scarto è in passi di 30 secondi.
	private static String totp(String base32, int scarto) throws Exception {
		String alfabeto = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
		ByteBuffer chiave = ByteBuffer.allocate(base32.length() * 5 / 8);
		int buffer = 0;
		int bit = 0;
		for (char c : base32.toCharArray()) {
			buffer = (buffer << 5) | alfabeto.indexOf(c);
			bit += 5;
			if (bit >= 8) {
				chiave.put((byte) (buffer >> (bit - 8)));
				bit -= 8;
			}
		}
		Mac mac = Mac.getInstance("HmacSHA1");
		mac.init(new SecretKeySpec(chiave.array(), "HmacSHA1"));
		byte[] hash = mac.doFinal(ByteBuffer.allocate(8).putLong(Instant.now().getEpochSecond() / 30 + scarto).array());
		int inizio = hash[hash.length - 1] & 0x0f;
		return "%06d".formatted((ByteBuffer.wrap(hash, inizio, 4).getInt() & 0x7fffffff) % 1_000_000);
	}
}
