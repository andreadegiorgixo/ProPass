package com.pro.pass;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.jayway.jsonpath.JsonPath;
import com.pro.pass.dto.AccountRequestDTO;
import com.pro.pass.dto.CompletaRecuperoDTO;
import com.pro.pass.dto.CredenzialiDTO;
import com.pro.pass.dto.IniziaRecuperoDTO;
import com.pro.pass.dto.Kdf;
import com.pro.pass.dto.RecuperoDTO;
import com.pro.pass.dto.Sigillo;
import com.pro.pass.exception.AccountException.RichiestaErrataCampiNonInseritiException;
import com.pro.pass.service.AccountService;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = "app.encryption.key=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")
@AutoConfigureMockMvc
class ChiaviApiTests {

	private static final String ACCESSO = Finti.chiave(1);
	private static final String RECUPERO = Finti.chiave(9);

	@Autowired MockMvc mvc;
	@Autowired AccountService accountService;
	@Autowired JdbcTemplate jdbc;

	private AccountRequestDTO registrazione;
	private String email;

	@BeforeEach
	void nuovoAccount() {
		email = UUID.randomUUID() + "@example.com";
		registrazione = Finti.registrazione(email, ACCESSO, RECUPERO);
		accountService.createAccountDTO(registrazione);
	}

	@Test
	void primaDellAccessoSiConosconoSoloSaleEParametri() throws Exception {
		prelogin(email)
				.andExpect(jsonPath("$.cifrato").value(true))
				.andExpect(jsonPath("$.sale").value(registrazione.getSale()))
				.andExpect(jsonPath("$.kdf.memoria").value(65536))
				.andExpect(jsonPath("$.chiaveVault").doesNotExist());

		// Un'email mai registrata riceve una risposta della stessa forma, sempre uguale.
		String ignota = UUID.randomUUID() + "@example.com";
		String prima = prelogin(ignota).andExpect(jsonPath("$.cifrato").value(true)).andReturn().getResponse()
				.getContentAsString();
		assertThat(prelogin(ignota).andReturn().getResponse().getContentAsString()).isEqualTo(prima);
		assertThat((String) JsonPath.read(prima, "$.sale")).isNotEqualTo(
				JsonPath.read(prelogin("x" + ignota).andReturn().getResponse().getContentAsString(), "$.sale"));
	}

	@Test
	void ilServerNonSalvaLeChiaviCheRiceve() {
		assertThat(jdbc.queryForMap("select password, recupero_impronta from account where email = ?", email))
				.satisfies(riga -> {
					assertThat((String) riga.get("password")).startsWith("$argon2id$").doesNotContain(ACCESSO);
					assertThat((String) riga.get("recupero_impronta")).startsWith("$argon2id$").doesNotContain(RECUPERO);
				});
	}

	@Test
	void rifiutaRegistrazioniConParametriDeboliOChiaviMalFormate() {
		rifiutata(r -> r.setKdf(new Kdf(1024, 3, 1)));
		rifiutata(r -> r.setKdf(new Kdf(65536, 1, 1)));
		rifiutata(r -> r.setKdf(null));
		rifiutata(r -> r.setSale(Finti.casuale(8)));
		rifiutata(r -> r.setPassword("una-password-in-chiaro"));
		rifiutata(r -> r.setChiaveVault(new Sigillo(Finti.casuale(12), Finti.casuale(32))));
		rifiutata(r -> r.setChiaveRecupero(null));
		rifiutata(r -> r.setChiaveVaultRecupero(null));
	}

	@Test
	void laChiaveDelVaultSiLeggeSoloConLaSessioneAncheSeBloccata() throws Exception {
		mvc.perform(get("/api/auth/chiave")).andExpect(status().isUnauthorized());
		MockHttpSession sessione = accesso(ACCESSO);
		mvc.perform(post("/api/auth/blocca").session(sessione).with(csrf())).andExpect(status().isOk());

		mvc.perform(get("/api/auth/chiave").session(sessione))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.sale").value(registrazione.getSale()))
				.andExpect(jsonPath("$.chiaveVault.ct").value(registrazione.getChiaveVault().ct()));
	}

	@Test
	void cambiarePasswordRiavvolgeLaChiaveEChiudeLeAltreSessioni() throws Exception {
		MockHttpSession questa = accesso(ACCESSO);
		MockHttpSession altra = accesso(ACCESSO);
		String sale = Finti.casuale(16);
		Sigillo avvolta = Finti.chiaveAvvolta();

		mvc.perform(corpo(put("/api/account/me/credenziali"), questa,
				new CredenzialiDTO("sbagliata", Finti.chiave(2), sale, Finti.KDF, avvolta)))
				.andExpect(status().isForbidden());
		mvc.perform(corpo(put("/api/account/me/credenziali"), questa,
				new CredenzialiDTO(ACCESSO, Finti.chiave(2), sale, Finti.KDF, avvolta)))
				.andExpect(status().isOk());

		assertThat(altra.isInvalid()).isTrue();
		prelogin(email).andExpect(jsonPath("$.sale").value(sale));
		mvc.perform(get("/api/auth/chiave").session(questa)).andExpect(jsonPath("$.chiaveVault.ct").value(avvolta.ct()));
		login(ACCESSO, new MockHttpSession()).andExpect(status().isUnauthorized());
		login(Finti.chiave(2), new MockHttpSession()).andExpect(status().isOk());
	}

	@Test
	void conLaChiaveDiRecuperoSiRientraEQuellaUsataNonValePiu() throws Exception {
		MockHttpSession vecchia = accesso(ACCESSO);
		mvc.perform(senzaSessione("/api/auth/recupero/inizia", new IniziaRecuperoDTO(email, Finti.chiave(8))))
				.andExpect(status().isUnauthorized());
		mvc.perform(senzaSessione("/api/auth/recupero/inizia", new IniziaRecuperoDTO("nessuno@example.com", RECUPERO)))
				.andExpect(status().isUnauthorized());
		mvc.perform(senzaSessione("/api/auth/recupero/inizia", new IniziaRecuperoDTO(email, RECUPERO)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.chiaveVaultRecupero.ct").value(registrazione.getChiaveVaultRecupero().ct()));

		MockHttpSession nuova = new MockHttpSession();
		mvc.perform(senzaSessione("/api/auth/recupero/completa", completa(RECUPERO, null)).session(nuova))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.email").value(email));

		assertThat(vecchia.isInvalid()).isTrue();
		mvc.perform(get("/api/auth/chiave").session(nuova)).andExpect(status().isOk());
		mvc.perform(get("/api/account/me/attivita").session(nuova))
				.andExpect(jsonPath("$[0].tipo").value("ACCESSO_RECUPERATO"));
		login(Finti.chiave(3), new MockHttpSession()).andExpect(status().isOk());
		login(ACCESSO, new MockHttpSession()).andExpect(status().isUnauthorized());
		mvc.perform(senzaSessione("/api/auth/recupero/inizia", new IniziaRecuperoDTO(email, RECUPERO)))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void ilRecuperoConLaChiaveSbagliataNonCambiaNullaEDopoTroppiTentativiSiFerma() throws Exception {
		for (int i = 0; i < 10; i++) {
			mvc.perform(senzaSessione("/api/auth/recupero/completa", completa(Finti.chiave(8), null)))
					.andExpect(status().isUnauthorized());
		}
		mvc.perform(senzaSessione("/api/auth/recupero/completa", completa(RECUPERO, null)))
				.andExpect(status().isTooManyRequests());
		login(ACCESSO, new MockHttpSession()).andExpect(status().isOk());
	}

	@Test
	void cambiareLaChiaveDiRecuperoRichiedeLaPassword() throws Exception {
		MockHttpSession sessione = accesso(ACCESSO);

		mvc.perform(corpo(put("/api/account/me/recupero"), sessione,
				new RecuperoDTO("sbagliata", Finti.chiave(7), Finti.chiaveAvvolta()))).andExpect(status().isForbidden());
		mvc.perform(corpo(put("/api/account/me/recupero"), sessione,
				new RecuperoDTO(ACCESSO, Finti.chiave(7), Finti.chiaveAvvolta()))).andExpect(status().isOk());

		mvc.perform(senzaSessione("/api/auth/recupero/inizia", new IniziaRecuperoDTO(email, RECUPERO)))
				.andExpect(status().isUnauthorized());
		mvc.perform(senzaSessione("/api/auth/recupero/inizia", new IniziaRecuperoDTO(email, Finti.chiave(7))))
				.andExpect(status().isOk());
	}

	@Test
	void conLaVerificaInDuePassaggiIlRecuperoChiedeAncheIlCodice() throws Exception {
		jdbc.update("update account set totp_attivo = true, totp_segreto = ? where email = ?", "non-usato", email);

		mvc.perform(senzaSessione("/api/auth/recupero/completa", completa(RECUPERO, null)))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.richiedeCodice").value(true));
		login(ACCESSO, new MockHttpSession()).andExpect(jsonPath("$.richiedeCodice").value(true));
	}

	private void rifiutata(java.util.function.Consumer<AccountRequestDTO> modifica) {
		AccountRequestDTO richiesta = Finti.registrazione();
		modifica.accept(richiesta);
		assertThatThrownBy(() -> accountService.createAccountDTO(richiesta))
				.isInstanceOf(RichiestaErrataCampiNonInseritiException.class);
		assertThat(accountService.accountExistsByEmail(richiesta.getEmail())).isFalse();
	}

	private CompletaRecuperoDTO completa(String chiaveRecupero, String codice) {
		return new CompletaRecuperoDTO(email, chiaveRecupero, codice, Finti.chiave(3), Finti.casuale(16), Finti.KDF,
				Finti.chiaveAvvolta(), Finti.chiave(4), Finti.chiaveAvvolta());
	}

	private ResultActions prelogin(String indirizzo) throws Exception {
		return mvc.perform(post("/api/auth/prelogin").contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"" + indirizzo + "\"}"));
	}

	private ResultActions login(String chiaveAccesso, MockHttpSession sessione) throws Exception {
		return mvc.perform(post("/api/auth/login").session(sessione).contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"" + email + "\",\"password\":\"" + chiaveAccesso + "\"}"));
	}

	private MockHttpSession accesso(String chiaveAccesso) throws Exception {
		MockHttpSession sessione = new MockHttpSession();
		login(chiaveAccesso, sessione).andExpect(status().isOk());
		return sessione;
	}

	private MockHttpServletRequestBuilder senzaSessione(String percorso, Object valore) {
		return post(percorso).contentType(MediaType.APPLICATION_JSON).content(Finti.json(valore));
	}

	private MockHttpServletRequestBuilder corpo(MockHttpServletRequestBuilder richiesta, MockHttpSession sessione,
			Object valore) {
		return richiesta.session(sessione).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(Finti.json(valore));
	}
}
