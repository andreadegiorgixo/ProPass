package com.pro.pass;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.List;

import javax.imageio.ImageIO;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import com.pro.pass.repository.AvatarRepository;
import com.pro.pass.service.AccountService;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = "app.encryption.key=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")
@AutoConfigureMockMvc
class AvatarApiTests {

	@Autowired MockMvc mvc;
	@Autowired AccountService accountService;
	@Autowired AvatarRepository avatarRepository;

	private Long accountId;

	@BeforeEach
	void nuovoAccount() {
		accountId = accountService.createAccountDTO(Finti.registrazione()).getId();
	}

	@Test
	void unNuovoAccountHaAvatarBiancoSenzaFoto() throws Exception {
		mvc.perform(get("/api/account/me").with(utente()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.avatarColore").value("#ffffff"))
				.andExpect(jsonPath("$.avatarVersione").isEmpty());
	}

	@Test
	void cambiaIlColore() throws Exception {
		mvc.perform(colore("#E4F45E"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.avatarColore").value("#e4f45e"));
		mvc.perform(get("/api/account/me").with(utente()))
				.andExpect(jsonPath("$.avatarColore").value("#e4f45e"));
	}

	@Test
	void rifiutaColoriNonValidi() throws Exception {
		for (String valore : new String[] { "red", "#fff", "#ffffff;x:1", "" }) {
			mvc.perform(colore(valore)).andExpect(status().isBadRequest());
		}
	}

	@Test
	void caricaLeggeERimuoveLaFoto() throws Exception {
		mvc.perform(carica(immagine("jpeg", 900, 600)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.avatarVersione").isNumber());

		byte[] salvata = mvc.perform(get("/api/account/me/avatar/immagine").with(utente()))
				.andExpect(status().isOk())
				.andExpect(content().contentType(MediaType.IMAGE_PNG))
				.andExpect(header().exists("ETag"))
				.andReturn().getResponse().getContentAsByteArray();
		BufferedImage immagine = ImageIO.read(new ByteArrayInputStream(salvata));
		assertThat(immagine.getWidth()).isEqualTo(512);
		assertThat(immagine.getHeight()).isEqualTo(512);

		// La seconda foto sostituisce la prima; quelle piccole non vengono ingrandite.
		mvc.perform(carica(immagine("png", 100, 80))).andExpect(status().isOk());
		assertThat(ImageIO.read(new ByteArrayInputStream(avatarRepository.findById(accountId).orElseThrow()
				.getImmagine())).getWidth()).isEqualTo(80);

		mvc.perform(delete("/api/account/me/avatar/immagine").with(utente()).with(csrf()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.avatarVersione").isEmpty());
		mvc.perform(get("/api/account/me/avatar/immagine").with(utente()))
				.andExpect(status().isNotFound());
	}

	@Test
	void rifiutaFileCheNonSonoImmaginiPngOJpeg() throws Exception {
		mvc.perform(carica("<svg onload=alert(1)>".getBytes())).andExpect(status().isBadRequest());
		mvc.perform(carica(immagine("gif", 10, 10))).andExpect(status().isBadRequest());
		mvc.perform(carica(new byte[0])).andExpect(status().isBadRequest());
		mvc.perform(carica(immagine("png", 2049, 10))).andExpect(status().isBadRequest());
		assertThat(avatarRepository.existsById(accountId)).isFalse();
	}

	@Test
	void rifiutaUnaFotoOltreUnMegabyte() throws Exception {
		// PNG valido, gonfiato con byte in coda: il decoder li ignorerebbe, il limite di peso no.
		byte[] pesante = java.util.Arrays.copyOf(immagine("png", 10, 10), 1024 * 1024 + 1);

		mvc.perform(carica(pesante))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.detail").value("L'immagine è troppo grande (massimo 1 MB)"));
		assertThat(avatarRepository.existsById(accountId)).isFalse();
	}

	@Test
	void senzaSessioneOSenzaCsrfNonSiEntra() throws Exception {
		mvc.perform(get("/api/account/me/avatar/immagine")).andExpect(status().isUnauthorized());
		mvc.perform(delete("/api/account/me/avatar/immagine").with(utente())).andExpect(status().isForbidden());
	}

	@Test
	void eliminandoLAccountSparisceAncheLaFoto() throws Exception {
		mvc.perform(carica(immagine("png", 40, 40))).andExpect(status().isOk());

		accountService.deleteAccountById(accountId);

		assertThat(avatarRepository.existsById(accountId)).isFalse();
	}

	private RequestPostProcessor utente() {
		return authentication(UsernamePasswordAuthenticationToken.authenticated(accountId, null, List.of()));
	}

	private org.springframework.test.web.servlet.RequestBuilder colore(String valore) {
		return put("/api/account/me/avatar/colore").with(utente()).with(csrf())
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"colore\":\"" + valore + "\"}");
	}

	private org.springframework.test.web.servlet.RequestBuilder carica(byte[] contenuto) {
		return multipart(HttpMethod.PUT, "/api/account/me/avatar/immagine")
				.file(new MockMultipartFile("file", "foto.png", "image/png", contenuto))
				.with(utente()).with(csrf());
	}

	private static byte[] immagine(String formato, int larghezza, int altezza) throws IOException {
		ByteArrayOutputStream uscita = new ByteArrayOutputStream();
		ImageIO.write(new BufferedImage(larghezza, altezza, BufferedImage.TYPE_INT_RGB), formato, uscita);
		return uscita.toByteArray();
	}
}
