import { argon2id } from 'hash-wasm';

import { Bytes, utf8 } from './bytes';

/** Parametri di Argon2id (com.pro.pass.dto.Kdf). La memoria è in KiB. */
export interface KdfParams {
  memoria: number;
  iterazioni: number;
  parallelismo: number;
}

export const DEFAULT_KDF: KdfParams = { memoria: 64 * 1024, iterazioni: 3, parallelismo: 1 };

export interface Argon2Job {
  password: string;
  salt: Bytes;
  kdf: KdfParams;
}

const inRange = (value: number, min: number, max: number) =>
  Number.isInteger(value) && value >= min && value <= max;

/** I parametri arrivano dal server o da un file: sotto il minimo non si deriva nulla. */
export function acceptableKdf(kdf: KdfParams): boolean {
  return (
    inRange(kdf.memoria, 19 * 1024, 1024 * 1024) &&
    inRange(kdf.iterazioni, 2, 10) &&
    inRange(kdf.parallelismo, 1, 4)
  );
}

export async function runArgon2({ password, salt, kdf }: Argon2Job): Promise<Bytes> {
  if (!acceptableKdf(kdf)) {
    throw new Error('Parametri di derivazione non validi');
  }
  const key = await argon2id({
    // La stessa password digitata su sistemi diversi deve dare la stessa chiave.
    password: utf8(password.normalize('NFKC')),
    salt,
    memorySize: kdf.memoria,
    iterations: kdf.iterazioni,
    parallelism: kdf.parallelismo,
    hashLength: 32,
    outputType: 'binary',
  });
  return new Uint8Array(key);
}
