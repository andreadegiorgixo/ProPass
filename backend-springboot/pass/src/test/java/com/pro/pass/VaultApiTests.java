package com.pro.pass;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import com.pro.pass.dto.ImportazioneDTO;
import com.pro.pass.dto.ModificaVoceDTO;
import com.pro.pass.dto.NuovaVoceDTO;
import com.pro.pass.dto.Sigillo;
import com.pro.pass.dto.VoceDTO;
import com.pro.pass.exception.AccountException.RichiestaErrataCampiNonInseritiException;
import com.pro.pass.exception.PasswordException.PasswordModificataAltroveException;
import com.pro.pass.service.AccountService;
import com.pro.pass.service.PasswordService;

// Girano su un MySQL usa e getta (Testcontainers): il database vero non viene toccato.
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = "app.encryption.key=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")
@AutoConfigureMockMvc
class VaultApiTests {

	@Autowired MockMvc mvc;
	@Autowired AccountService accountService;
	@Autowired PasswordService passwordService;
	@Autowired JdbcTemplate jdbc;

	private Long accountId;

	@BeforeEach
	void nuovoAccount() {
		accountId = creaAccount();
	}

	@Test
	void conservaIBlocchiCifratiCosiComeArrivano() throws Exception {
		NuovaVoceDTO nuova = Finti.voce();

		mvc.perform(come(post("/password"), accountId).contentType(MediaType.APPLICATION_JSON).content(Finti.json(nuova)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.versione").value(0));
		mvc.perform(come(get("/password"), accountId))
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].uid").value(nuova.uid()))
				.andExpect(jsonPath("$[0].dati.iv").value(nuova.dati().iv()))
				.andExpect(jsonPath("$[0].dati.ct").value(nuova.dati().ct()))
				.andExpect(jsonPath("$[0].creazionePassword").exists())
				.andExpect(jsonPath("$[0].password").doesNotExist())
				.andExpect(jsonPath("$[0].nomePassword").doesNotExist());

		assertThat(jdbc.queryForMap("select nome_password, password, link, username, note, dati from password where uid = ?",
				nuova.uid()))
				.containsEntry("nome_password", null)
				.containsEntry("password", null)
				.containsEntry("link", null)
				.containsEntry("username", null)
				.containsEntry("note", null)
				.containsEntry("dati", nuova.dati().iv() + "." + nuova.dati().ct());
	}

	@Test
	void rifiutaBlocchiEIdentificativiMalFormati() {
		String uid = Finti.voce().uid();

		assertThatThrownBy(() -> passwordService.crea(accountId, new NuovaVoceDTO("1", Finti.sigillo())))
				.isInstanceOf(RichiestaErrataCampiNonInseritiException.class);
		for (Sigillo sbagliato : new Sigillo[] { null, new Sigillo(Finti.casuale(11), Finti.casuale(32)),
				new Sigillo(Finti.casuale(12), Finti.casuale(15)), new Sigillo(Finti.casuale(12), "non base64!"),
				new Sigillo(Finti.casuale(12), "A".repeat(400_004)) }) {
			assertThatThrownBy(() -> passwordService.crea(accountId, new NuovaVoceDTO(uid, sbagliato)))
					.isInstanceOf(RichiestaErrataCampiNonInseritiException.class);
		}
		assertThat(passwordService.elenco(accountId)).isEmpty();
	}

	@Test
	void lUidEUnicoPerAccount() {
		NuovaVoceDTO voce = Finti.voce();
		passwordService.crea(accountId, voce);

		assertThatThrownBy(() -> passwordService.crea(accountId, voce))
				.isInstanceOf(PasswordModificataAltroveException.class);
		assertThat(passwordService.crea(creaAccount(), voce).uid()).isEqualTo(voce.uid());
	}

	@Test
	void rifiutaUnaModificaPartitaDaUnaVersioneVecchia() throws Exception {
		Long id = passwordService.crea(accountId, Finti.voce()).id();
		String corpo = Finti.json(new ModificaVoceDTO(null, Finti.sigillo(), 0L));

		mvc.perform(come(put("/password/" + id), accountId).contentType(MediaType.APPLICATION_JSON).content(corpo))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.versione").value(1));
		mvc.perform(come(put("/password/" + id), accountId).contentType(MediaType.APPLICATION_JSON).content(corpo))
				.andExpect(status().isConflict());
		mvc.perform(come(put("/password/" + id), accountId).contentType(MediaType.APPLICATION_JSON)
				.content(Finti.json(new ModificaVoceDTO(null, Finti.sigillo(), null))))
				.andExpect(status().isBadRequest());
	}

	@Test
	void lImportazioneEntraTuttaInsiemeOPerNiente() throws Exception {
		VoceDTO esistente = passwordService.crea(accountId, Finti.voce());

		assertThatThrownBy(() -> passwordService.importa(accountId, new ImportazioneDTO(
				List.of(Finti.voce(), new NuovaVoceDTO("rotto", Finti.sigillo())),
				List.of(new ModificaVoceDTO(esistente.id(), Finti.sigillo(), 0L)))))
				.isInstanceOf(RichiestaErrataCampiNonInseritiException.class);
		assertThatThrownBy(() -> passwordService.importa(accountId, new ImportazioneDTO(
				List.of(Finti.voce()), List.of(new ModificaVoceDTO(esistente.id(), Finti.sigillo(), 7L)))))
				.isInstanceOf(PasswordModificataAltroveException.class);
		assertThat(passwordService.elenco(accountId)).containsExactly(passwordService.elenco(accountId).get(0))
				.extracting(VoceDTO::dati).containsExactly(esistente.dati());

		Sigillo aggiornati = Finti.sigillo();
		mvc.perform(come(post("/password/importazione"), accountId).contentType(MediaType.APPLICATION_JSON)
				.content(Finti.json(new ImportazioneDTO(List.of(Finti.voce(), Finti.voce()),
						List.of(new ModificaVoceDTO(esistente.id(), aggiornati, 0L))))))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(3))
				.andExpect(jsonPath("$[0].versione").value(1))
				.andExpect(jsonPath("$[0].dati.ct").value(aggiornati.ct()));
		assertThat(passwordService.elenco(accountId)).hasSize(3);
	}

	@Test
	void unImportazioneHaUnTetto() {
		List<NuovaVoceDTO> troppe = new ArrayList<>(Collections.nCopies(PasswordService.MAX_IMPORTAZIONE + 1, Finti.voce()));

		assertThatThrownBy(() -> passwordService.importa(accountId, new ImportazioneDTO(troppe, null)))
				.hasMessageContaining("2000");
		assertThatThrownBy(() -> passwordService.importa(accountId, new ImportazioneDTO(null, null)))
				.isInstanceOf(RichiestaErrataCampiNonInseritiException.class);
	}

	@Test
	void eliminareSpostaNelCestinoDaCuiSiPuoRipristinare() throws Exception {
		Long id = passwordService.crea(accountId, Finti.voce()).id();

		mvc.perform(come(delete("/password/" + id), accountId)).andExpect(status().isOk());
		mvc.perform(come(get("/password"), accountId)).andExpect(jsonPath("$.length()").value(0));
		mvc.perform(come(get("/password/cestino"), accountId))
				.andExpect(jsonPath("$[0].id").value(id))
				.andExpect(jsonPath("$[0].eliminataIl").exists());

		mvc.perform(come(post("/password/cestino/" + id + "/ripristino"), accountId)).andExpect(status().isOk());
		mvc.perform(come(get("/password"), accountId)).andExpect(jsonPath("$.length()").value(1));
	}

	@Test
	void leVociDiUnAccountNonSiToccanoDaUnAltro() throws Exception {
		Long id = passwordService.crea(accountId, Finti.voce()).id();
		Long estraneo = creaAccount();
		String corpo = Finti.json(new ModificaVoceDTO(null, Finti.sigillo(), 0L));

		mvc.perform(come(get("/password"), estraneo)).andExpect(jsonPath("$.length()").value(0));
		mvc.perform(come(put("/password/" + id), estraneo).contentType(MediaType.APPLICATION_JSON).content(corpo))
				.andExpect(status().isNotFound());
		mvc.perform(come(delete("/password/" + id), estraneo)).andExpect(status().isNotFound());
		passwordService.sposta(accountId, id);
		mvc.perform(come(post("/password/cestino/" + id + "/ripristino"), estraneo)).andExpect(status().isNotFound());
		mvc.perform(come(delete("/password/cestino/" + id), estraneo)).andExpect(status().isNotFound());
		mvc.perform(come(delete("/password/cestino"), estraneo)).andExpect(status().isOk());
		assertThat(passwordService.cestino(accountId)).hasSize(1);
	}

	@Test
	void ciòCheStaNelCestinoDaPiuDiTrentaGiorniSparisce() {
		Long vecchia = passwordService.crea(accountId, Finti.voce()).id();
		Long recente = passwordService.crea(accountId, Finti.voce()).id();
		passwordService.sposta(accountId, vecchia);
		passwordService.sposta(accountId, recente);
		jdbc.update("update password set eliminata_il = ? where id = ?",
				java.sql.Timestamp.from(Instant.now().minus(Duration.ofDays(31))), vecchia);

		passwordService.eliminaScadute();

		assertThat(passwordService.cestino(accountId)).extracting(VoceDTO::id).containsExactly(recente);
	}

	@Test
	void eliminandoLAccountSparisconoAncheLeVoci() {
		Long id = passwordService.crea(accountId, Finti.voce()).id();
		passwordService.sposta(accountId, id);

		accountService.deleteAccountById(accountId);

		assertThat(jdbc.queryForObject("select count(*) from password where id = ?", Integer.class, id)).isZero();
	}

	@Test
	void lEsportazioneRichiedeLaPasswordEDopoCinqueErroriSiBlocca() throws Exception {
		mvc.perform(esporta(Finti.chiave(1))).andExpect(status().isOk());
		mvc.perform(come(get("/account/me/attivita"), accountId))
				.andExpect(jsonPath("$[0].tipo").value("ESPORTAZIONE"));
		for (int i = 0; i < 5; i++) {
			mvc.perform(esporta("sbagliata")).andExpect(status().isForbidden());
		}
		mvc.perform(esporta(Finti.chiave(1))).andExpect(status().isTooManyRequests());
	}

	@Test
	void senzaSessioneOSenzaCsrfNonSiPassa() throws Exception {
		mvc.perform(get("/password")).andExpect(status().isUnauthorized());
		mvc.perform(post("/password").with(utente(accountId)).contentType(MediaType.APPLICATION_JSON)
				.content(Finti.json(Finti.voce()))).andExpect(status().isForbidden());
	}

	@Test
	void laConfigurazioneDiGoogleRisponde() throws Exception {
		mvc.perform(come(get("/password/google"), accountId)).andExpect(status().isOk());
	}

	private Long creaAccount() {
		return accountService.createAccountDTO(Finti.registrazione()).getId();
	}

	private MockHttpServletRequestBuilder esporta(String chiaveAccesso) {
		return come(post("/account/me/esportazione"), accountId).contentType(MediaType.APPLICATION_JSON)
				.content("{\"password\":\"" + chiaveAccesso + "\"}");
	}

	private MockHttpServletRequestBuilder come(MockHttpServletRequestBuilder richiesta, Long account) {
		return richiesta.with(utente(account)).with(csrf());
	}

	private RequestPostProcessor utente(Long account) {
		return authentication(UsernamePasswordAuthenticationToken.authenticated(account, null, List.of()));
	}
}
