package com.pro.pass;

import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;
import java.util.UUID;

import com.pro.pass.dto.AccountRequestDTO;
import com.pro.pass.dto.Kdf;
import com.pro.pass.dto.NuovaVoceDTO;
import com.pro.pass.dto.Sigillo;

import tools.jackson.databind.json.JsonMapper;

// Dati finti con la forma di ciò che manda il browser: il server non può distinguerli da quelli veri.
final class Finti {

	static final Kdf KDF = new Kdf(64 * 1024, 3, 1);

	private static final SecureRandom CASO = new SecureRandom();
	private static final JsonMapper JSON = JsonMapper.builder().build();

	private Finti() {
	}

	/** Una chiave di 32 byte sempre uguale per lo stesso numero. */
	static String chiave(int numero) {
		byte[] byte32 = new byte[32];
		Arrays.fill(byte32, (byte) numero);
		return Base64.getEncoder().encodeToString(byte32);
	}

	static String casuale(int byteRichiesti) {
		byte[] valore = new byte[byteRichiesti];
		CASO.nextBytes(valore);
		return Base64.getEncoder().encodeToString(valore);
	}

	static Sigillo sigillo() {
		return new Sigillo(casuale(12), casuale(64));
	}

	static Sigillo chiaveAvvolta() {
		return new Sigillo(casuale(12), casuale(48));
	}

	static NuovaVoceDTO voce() {
		return new NuovaVoceDTO(UUID.randomUUID().toString(), sigillo());
	}

	static AccountRequestDTO registrazione(String email, String chiaveAccesso, String chiaveRecupero) {
		AccountRequestDTO richiesta = new AccountRequestDTO();
		richiesta.setUsername("mario");
		richiesta.setEmail(email);
		richiesta.setPassword(chiaveAccesso);
		richiesta.setSale(casuale(16));
		richiesta.setKdf(KDF);
		richiesta.setChiaveVault(chiaveAvvolta());
		richiesta.setChiaveRecupero(chiaveRecupero);
		richiesta.setChiaveVaultRecupero(chiaveAvvolta());
		richiesta.setAccettaTermini(true);
		return richiesta;
	}

	static AccountRequestDTO registrazione() {
		return registrazione(UUID.randomUUID() + "@example.com", chiave(1), chiave(9));
	}

	static String json(Object valore) {
		return JSON.writeValueAsString(valore);
	}
}
