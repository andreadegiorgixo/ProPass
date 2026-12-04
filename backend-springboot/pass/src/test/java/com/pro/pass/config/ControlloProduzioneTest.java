package com.pro.pass.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;

import org.junit.jupiter.api.Test;

class ControlloProduzioneTest {

	private static final String DATABASE = "jdbc:mysql://db.example:3306/propass?sslMode=VERIFY_IDENTITY";

	private static ImpostazioniApp impostazioni(String url, boolean verifica, String titolare) {
		return new ImpostazioniApp(url, new ImpostazioniApp.Email(verifica, "propass@example.com"), true,
				new ImpostazioniApp.Titolare(titolare, "privacy@example.com", ""),
				new ImpostazioniApp.Limiti(1, 1, 1, 1, 1, 1, 1, 1, 1, 1, Duration.ofHours(1)));
	}

	@Test
	void unaConfigurazioneCompletaPassa() {
		assertThat(ControlloProduzione.problemi(impostazioni("https://propass.example", true, "Titolare"), DATABASE,
				"smtp.example")).isEmpty();
	}

	@Test
	void ciòCheMancaOENonSicuroFermaLAvvio() {
		assertThat(ControlloProduzione.problemi(impostazioni("http://propass.example/", false, ""),
				"jdbc:mysql://db.example:3306/propass", "")).hasSize(6);
	}
}
