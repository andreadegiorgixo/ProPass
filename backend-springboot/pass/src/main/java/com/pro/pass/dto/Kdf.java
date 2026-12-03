package com.pro.pass.dto;

// Parametri di Argon2id usati dal browser (memoria in KiB).
public record Kdf(int memoria, int iterazioni, int parallelismo) {
}
