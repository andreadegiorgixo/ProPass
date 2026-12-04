package com.pro.pass;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.after;
import static org.mockito.Mockito.atLeast;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import com.pro.pass.dto.AccountRequestDTO;
import com.pro.pass.repository.AccountRepository;
import com.pro.pass.service.VerificaEmailService;

// La registrazione aperta al pubblico: l'account vale solo dopo la conferma dell'email.
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = { "app.encryption.key=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
		"app.email.verifica=true", "app.email.mittente=propass@example.com", "app.url=https://propass.example" })
@AutoConfigureMockMvc
class VerificaEmailApiTests {

	private static final String ACCESSO = Finti.chiave(1);

	@Autowired MockMvc mvc;
	@Autowired AccountRepository accountRepository;
	@Autowired VerificaEmailService verificaEmailService;
	@Autowired JdbcTemplate jdbc;
	@MockitoBean JavaMailSender posta;

	private String email;

	@BeforeEach
	void indirizzoNuovo() {
		email = UUID.randomUUID() + "@example.com";
	}

	@Test
	void senzaIlLinkNonSiEntraEColLinkSi() throws Exception {
		registra(email, ACCESSO).andExpect(status().isOk()).andExpect(jsonPath("$.daVerificare").value(true));
		String token = token(email);

		login(email, Finti.chiave(2), null).andExpect(status().isUnauthorized());
		login(email, ACCESSO, null).andExpect(status().isForbidden()).andExpect(jsonPath("$.daVerificare").value(true));
		login(email, ACCESSO, "inventato").andExpect(status().isForbidden());
		login(email, ACCESSO, token).andExpect(status().isOk());
		// Confermato una volta, non serve più.
		login(email, ACCESSO, null).andExpect(status().isOk());
	}

	@Test
	void ilDatabaseNonConservaIlLinkInChiaro() throws Exception {
		registra(email, ACCESSO);
		String token = token(email);

		assertThat(jdbc.queryForList("select impronta from token_email", String.class))
				.isNotEmpty().doesNotContain(token).allMatch(impronta -> impronta.length() == 64);
	}

	@Test
	void registrareUnEmailGiaUsataNonSiDistingueDaUnaNuova() throws Exception {
		registra(email, ACCESSO);
		login(email, ACCESSO, token(email)).andExpect(status().isOk());

		registra(email.toUpperCase(), Finti.chiave(3)).andExpect(status().isOk())
				.andExpect(jsonPath("$.daVerificare").value(true));

		assertThat(ultimo(email).getSubject()).isEqualTo("Hai già un account");
		login(email, ACCESSO, null).andExpect(status().isOk());
		login(email, Finti.chiave(3), null).andExpect(status().isUnauthorized());
	}

	@Test
	void chiRiprovaPrimaDellaConfermaSostituisceIlTentativoPrecedente() throws Exception {
		registra(email, ACCESSO);
		String primo = token(email);
		registra(email, Finti.chiave(4));
		String secondo = token(email);

		assertThat(secondo).isNotEqualTo(primo);
		login(email, ACCESSO, primo).andExpect(status().isUnauthorized());
		// Il link di un altro non si può confermare senza la sua password.
		login(email, ACCESSO, secondo).andExpect(status().isUnauthorized());
		login(email, Finti.chiave(4), secondo).andExpect(status().isOk());
	}

	@Test
	void unAccountMaiConfermatoNonSiRecuperaESparisceQuandoIlLinkScade() throws Exception {
		registra(email, ACCESSO);
		mvc.perform(post("/api/auth/recupero/inizia").contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"" + email + "\",\"chiaveRecupero\":\"" + Finti.chiave(9) + "\"}"))
				.andExpect(status().isUnauthorized());

		verificaEmailService.pulisci();
		assertThat(accountRepository.existsByEmail(email)).isTrue();
		jdbc.update("update token_email set scade_il = date_sub(utc_timestamp(6), interval 1 day)");
		verificaEmailService.pulisci();
		assertThat(accountRepository.existsByEmail(email)).isFalse();
	}

	@Test
	void ilReinvioRispondeSempreAlloStessoModo() throws Exception {
		reinvia("nessuno-" + email).andExpect(status().isOk());
		verify(posta, after(300).never()).send(any(SimpleMailMessage.class));

		registra(email, ACCESSO);
		String primo = token(email);
		reinvia(email).andExpect(status().isOk());
		assertThat(attendi(email, 2)).hasSize(2);
		login(email, ACCESSO, primo).andExpect(status().isForbidden());
		login(email, ACCESSO, token(email)).andExpect(status().isOk());
	}

	@Test
	void senzaAccettareITerminiNonSiCreaNulla() throws Exception {
		AccountRequestDTO richiesta = Finti.registrazione(email, ACCESSO, Finti.chiave(9));
		richiesta.setAccettaTermini(false);
		mvc.perform(post("/api/account").contentType(MediaType.APPLICATION_JSON).content(Finti.json(richiesta)))
				.andExpect(status().isBadRequest());
		assertThat(accountRepository.existsByEmail(email)).isFalse();
		verify(posta, never()).send(any(SimpleMailMessage.class));
	}

	@Test
	void ilCambioDiEmailValeSoloDopoIlLinkAlNuovoIndirizzo() throws Exception {
		registra(email, ACCESSO);
		MockHttpSession sessione = new MockHttpSession();
		login(sessione, email, ACCESSO, token(email)).andExpect(status().isOk());
		String nuova = "nuova-" + email;

		mvc.perform(put("/api/account/me").session(sessione).with(csrf()).contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"" + nuova + "\",\"passwordAttuale\":\"" + ACCESSO + "\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.email").value(email))
				.andExpect(jsonPath("$.emailInAttesa").value(nuova));
		String token = token(nuova);

		// Il link da solo non basta: serve la sessione del proprietario.
		mvc.perform(post("/api/account/me/email/conferma").with(csrf()).contentType(MediaType.APPLICATION_JSON)
				.content("{\"token\":\"" + token + "\"}")).andExpect(status().isUnauthorized());
		mvc.perform(post("/api/account/me/email/conferma").session(sessione).with(csrf())
				.contentType(MediaType.APPLICATION_JSON).content("{\"token\":\"" + token + "\"}"))
				.andExpect(status().isOk()).andExpect(jsonPath("$.email").value(nuova));
		mvc.perform(get("/api/account/me").session(sessione)).andExpect(jsonPath("$.emailInAttesa").doesNotExist());
		login(nuova, ACCESSO, null).andExpect(status().isOk());
	}

	// ---------------------- aiuti ----------------------

	private ResultActions registra(String indirizzo, String accesso) throws Exception {
		return mvc.perform(post("/api/account").contentType(MediaType.APPLICATION_JSON)
				.content(Finti.json(Finti.registrazione(indirizzo, accesso, Finti.chiave(9)))));
	}

	private ResultActions reinvia(String indirizzo) throws Exception {
		return mvc.perform(post("/api/auth/verifica/reinvia").contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"" + indirizzo + "\"}"));
	}

	private ResultActions login(String indirizzo, String accesso, String token) throws Exception {
		return login(new MockHttpSession(), indirizzo, accesso, token);
	}

	private ResultActions login(MockHttpSession sessione, String indirizzo, String accesso, String token)
			throws Exception {
		String extra = token == null ? "" : ",\"tokenVerifica\":\"" + token + "\"";
		return mvc.perform(post("/api/auth/login").session(sessione).contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\":\"" + indirizzo + "\",\"password\":\"" + accesso + "\"" + extra + "}"));
	}

	private List<SimpleMailMessage> attendi(String indirizzo, int quanti) {
		ArgumentCaptor<SimpleMailMessage> catturati = ArgumentCaptor.forClass(SimpleMailMessage.class);
		long fine = System.currentTimeMillis() + 5000;
		while (true) {
			verify(posta, timeout(5000).atLeast(1)).send(catturati.capture());
			List<SimpleMailMessage> suoi = catturati.getAllValues().stream()
					.filter(m -> indirizzo.equals(m.getTo()[0])).distinct().toList();
			if (suoi.size() >= quanti || System.currentTimeMillis() > fine) {
				return suoi;
			}
			catturati = ArgumentCaptor.forClass(SimpleMailMessage.class);
			Thread.onSpinWait();
		}
	}

	private SimpleMailMessage ultimo(String indirizzo) throws InterruptedException {
		// La spedizione avviene in disparte: si aspetta che la coda si svuoti.
		Thread.sleep(300);
		List<SimpleMailMessage> suoi = attendi(indirizzo, 1);
		assertThat(suoi).isNotEmpty();
		return suoi.get(suoi.size() - 1);
	}

	private String token(String indirizzo) throws InterruptedException {
		Matcher trovato = Pattern.compile("https://propass\\.example/\\S*#t=([A-Za-z0-9_-]+)")
				.matcher(ultimo(indirizzo).getText());
		assertThat(trovato.find()).isTrue();
		return trovato.group(1);
	}
}
