package com.pro.pass;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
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
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import com.pro.pass.dto.ConversioneDTO;
import com.pro.pass.dto.Sigillo;
import com.pro.pass.dto.VoceConvertitaDTO;
import com.pro.pass.entity.Account;
import com.pro.pass.repository.AccountRepository;
import com.pro.pass.service.CifraturaService;

// Il passaggio degli account nati prima della cifratura nel browser. Le righe "vecchie" si scrivono
// a mano, come le lasciava la versione precedente.
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = "app.encryption.key=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")
@AutoConfigureMockMvc
class ConversioneApiTests {

	private static final String VECCHIA = "password-di-una-volta";

	@Autowired MockMvc mvc;
	@Autowired AccountRepository accountRepository;
	@Autowired PasswordEncoder passwordEncoder;
	@Autowired CifraturaService cifraturaService;
	@Autowired JdbcTemplate jdbc;

	private Long accountId;
	private String email;
	private Long attiva;
	private Long cestinata;

	@BeforeEach
	void accountDiUnaVolta() {
		email = UUID.randomUUID() + "@example.com";
		accountId = accountRepository
				.save(new Account(null, "mario", email, passwordEncoder.encode(VECCHIA), LocalDate.now())).getId();
		attiva = voceVecchia("Banca", "segreto-finto-1", null);
		cestinata = voceVecchia("Posta", "segreto-finto-2", Instant.now());
		jdbc.update("insert into password_storico (password_id, password, sostituita_il) values (?, ?, ?)", attiva,
				cifraturaService.cifra("segreto-finto-0"), Timestamp.from(Instant.now()));
		jdbc.update("insert into account_preferenza (account_id, tipo, valore) values (?, 'impostazioni', ?)", accountId,
				"{\"theme\":\"dark\"}");
	}

	@Test
	void primaDellaConversioneSiEntraComeSempreMaIlVaultNonSiUsa() throws Exception {
		mvc.perform(post("/api/auth/prelogin").contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"" + email + "\"}"))
				.andExpect(jsonPath("$.cifrato").value(false))
				.andExpect(jsonPath("$.sale").isEmpty());
		MockHttpSession sessione = new MockHttpSession();
		login(VECCHIA, sessione).andExpect(status().isOk()).andExpect(jsonPath("$.cifrato").value(false));

		mvc.perform(get("/api/password").session(sessione)).andExpect(status().isConflict());
		mvc.perform(get("/api/password/cestino").session(sessione)).andExpect(status().isConflict());
		mvc.perform(get("/api/account/me/preferenze").session(sessione)).andExpect(status().isConflict());
		mvc.perform(get("/api/auth/chiave").session(sessione)).andExpect(status().isConflict());

		mvc.perform(get("/api/conversione").session(sessione))
				.andExpect(status().isOk())
				.andExpect(header().string("Cache-Control", "no-store"))
				.andExpect(jsonPath("$.voci.length()").value(2))
				.andExpect(jsonPath("$.voci[0].nomePassword").value("Banca"))
				.andExpect(jsonPath("$.voci[0].password").value("segreto-finto-1"))
				.andExpect(jsonPath("$.voci[0].etichette[1]").value("due"))
				.andExpect(jsonPath("$.voci[0].preferita").value(true))
				.andExpect(jsonPath("$.voci[0].storico[0].password").value("segreto-finto-0"))
				.andExpect(jsonPath("$.voci[1].eliminataIl").exists())
				.andExpect(jsonPath("$.preferenze.impostazioni.theme").value("dark"));
	}

	@Test
	void seMancaUnaVoceOELaVersioneECambiataNonSiToccaNiente() throws Exception {
		MockHttpSession sessione = accesso();

		converti(sessione, richiesta("sbagliata", voce(attiva, 0), voce(cestinata, 0))).andExpect(status().isForbidden());
		converti(sessione, richiesta(VECCHIA, voce(attiva, 0))).andExpect(status().isConflict());
		converti(sessione, richiesta(VECCHIA, voce(attiva, 0), voce(cestinata, 5))).andExpect(status().isConflict());
		converti(sessione, richiesta(VECCHIA, voce(attiva, 0), voce(attiva, 0))).andExpect(status().isConflict());
		converti(sessione, richiesta(VECCHIA, voce(attiva, 0), new VoceConvertitaDTO(cestinata, 0, "rotto",
				Finti.sigillo()))).andExpect(status().isBadRequest());

		assertThat(jdbc.queryForList("select nome_password from password where account_id = ? order by id", String.class,
				accountId)).containsExactly("Banca", "Posta");
		assertThat(jdbc.queryForObject("select count(*) from password where account_id = ? and dati is not null",
				Integer.class, accountId)).isZero();
		assertThat(accountRepository.findById(accountId).orElseThrow().isCifrato()).isFalse();
		login(VECCHIA, new MockHttpSession()).andExpect(status().isOk());
	}

	@Test
	void convertitoLAccountNonRestaNienteDiLeggibile() throws Exception {
		MockHttpSession questa = accesso();
		MockHttpSession altra = accesso();
		VoceConvertitaDTO prima = voce(attiva, 0);
		ConversioneDTO richiesta = richiesta(VECCHIA, prima, voce(cestinata, 0));

		converti(questa, richiesta).andExpect(status().isOk());

		assertThat(altra.isInvalid()).isTrue();
		assertThat(jdbc.queryForList(
				"select concat_ws('|', nome_password, password, link, username, note, cartella, etichette) from password where account_id = ?",
				String.class, accountId)).containsExactly("", "");
		assertThat(jdbc.queryForObject("select count(*) from password_storico where password_id in (?, ?)", Integer.class,
				attiva, cestinata)).isZero();
		assertThat(jdbc.queryForList("select valore from account_preferenza where account_id = ?", String.class, accountId))
				.singleElement().asString().doesNotContain("theme");

		mvc.perform(get("/api/password").session(questa))
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].uid").value(prima.uid()))
				.andExpect(jsonPath("$[0].dati.ct").value(prima.dati().ct()));
		mvc.perform(get("/api/password/cestino").session(questa)).andExpect(jsonPath("$.length()").value(1));
		mvc.perform(get("/api/conversione").session(questa)).andExpect(status().isConflict());
		converti(questa, richiesta).andExpect(status().isForbidden());
		mvc.perform(get("/api/account/me/attivita").session(questa))
				.andExpect(jsonPath("$[0].tipo").value("CIFRATURA_ATTIVATA"));
		login(VECCHIA, new MockHttpSession()).andExpect(status().isUnauthorized());
		login(Finti.chiave(5), new MockHttpSession()).andExpect(status().isOk()).andExpect(jsonPath("$.cifrato").value(true));
	}

	private Long voceVecchia(String nome, String segreto, Instant eliminata) {
		String link = nome.toLowerCase() + ".example";
		jdbc.update("""
				insert into password (account_id, nome_password, password, link, username, note, creazione_password,
				                      preferita, cartella, etichette, due_fattori, versione, eliminata_il)
				values (?, ?, ?, ?, 'utente-di-prova', 'nota', ?, true, 'Casa', ?, false, 0, ?)""",
				accountId, nome, cifraturaService.cifra(segreto), link, LocalDate.now(), "uno\ndue",
				eliminata == null ? null : Timestamp.from(eliminata));
		return jdbc.queryForObject("select id from password where account_id = ? and link = ?", Long.class, accountId, link);
	}

	private static VoceConvertitaDTO voce(Long id, long versione) {
		return new VoceConvertitaDTO(id, versione, UUID.randomUUID().toString(), Finti.sigillo());
	}

	private static ConversioneDTO richiesta(String passwordAttuale, VoceConvertitaDTO... voci) {
		Map<String, Sigillo> preferenze = Map.of("impostazioni", Finti.sigillo());
		return new ConversioneDTO(passwordAttuale, Finti.chiave(5), Finti.casuale(16), Finti.KDF, Finti.chiaveAvvolta(),
				Finti.chiave(6), Finti.chiaveAvvolta(), List.of(voci), preferenze);
	}

	private ResultActions converti(MockHttpSession sessione, ConversioneDTO richiesta) throws Exception {
		return mvc.perform(post("/api/conversione").session(sessione).with(csrf()).contentType(MediaType.APPLICATION_JSON)
				.content(Finti.json(richiesta)));
	}

	private ResultActions login(String password, MockHttpSession sessione) throws Exception {
		return mvc.perform(post("/api/auth/login").session(sessione).contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"));
	}

	private MockHttpSession accesso() throws Exception {
		MockHttpSession sessione = new MockHttpSession();
		login(VECCHIA, sessione).andExpect(status().isOk());
		return sessione;
	}
}
