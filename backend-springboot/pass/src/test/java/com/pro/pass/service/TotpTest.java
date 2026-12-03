package com.pro.pass.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.Test;

class TotpTest {

	// Segreto e istanti dell'appendice B di RFC 6238 (SHA-1); le ultime 6 cifre dei codici a 8.
	private static final byte[] SEGRETO = "12345678901234567890".getBytes(StandardCharsets.US_ASCII);

	@Test
	void rispettaIVettoriDellaRfc() {
		assertThat(Totp.codice(SEGRETO, 59 / 30)).isEqualTo("287082");
		assertThat(Totp.codice(SEGRETO, 1111111109L / 30)).isEqualTo("081804");
		assertThat(Totp.codice(SEGRETO, 1234567890L / 30)).isEqualTo("005924");
		assertThat(Totp.codice(SEGRETO, 20000000000L / 30)).isEqualTo("353130");
	}

	@Test
	void tolleraTrentaSecondiDiScartoENonDiPiu() {
		String codice = Totp.codice(SEGRETO, 100);
		assertThat(Totp.passoValido(SEGRETO, codice, 101 * 30)).hasValue(100);
		assertThat(Totp.passoValido(SEGRETO, codice, 99 * 30)).hasValue(100);
		assertThat(Totp.passoValido(SEGRETO, codice, 102 * 30)).isEmpty();
	}

	@Test
	void base32VaEViene() {
		assertThat(Totp.base32(SEGRETO)).isEqualTo("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
		assertThat(Totp.daBase32("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ")).isEqualTo(SEGRETO);
	}
}
