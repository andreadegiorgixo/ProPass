import { Bytes, fromBase64, fromUtf8, randomBytes, toBase64, utf8 } from './bytes';

/** Un blocco cifrato con AES-256-GCM, come lo conserva il server (com.pro.pass.dto.Sigillo). */
export interface Sealed {
  iv: string;
  ct: string;
}

/** Il contesto autenticato di ogni blocco: spostarlo altrove lo rende illeggibile. */
export const AAD = {
  entry: (uid: string) => `voce:${uid}:v1`,
  preference: (kind: string) => `preferenza:${kind}:v1`,
  masterVaultKey: 'chiave-vault:master:v1',
  recoveryVaultKey: 'chiave-vault:recupero:v1',
  backup: 'backup:v1',
} as const;

export async function hkdf(secret: Bytes, info: string): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: utf8(info) },
    key,
    256,
  );
  return new Uint8Array(bits);
}

/** Chiave AES non estraibile: una volta importata, i suoi byte non si possono più rileggere. */
export const importAesKey = (raw: Bytes): Promise<CryptoKey> =>
  crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);

export async function seal(key: CryptoKey, plain: Bytes, aad: string): Promise<Sealed> {
  const iv = randomBytes(12);
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: utf8(aad) },
    key,
    plain,
  );
  return { iv: toBase64(iv), ct: toBase64(new Uint8Array(encrypted)) };
}

export async function open(key: CryptoKey, sealed: Sealed, aad: string): Promise<Bytes> {
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(sealed.iv), additionalData: utf8(aad) },
    key,
    fromBase64(sealed.ct),
  );
  return new Uint8Array(plain);
}

export const sealJson = (key: CryptoKey, value: unknown, aad: string): Promise<Sealed> =>
  seal(key, utf8(JSON.stringify(value)), aad);

export async function openJson(key: CryptoKey, sealed: Sealed, aad: string): Promise<unknown> {
  return JSON.parse(fromUtf8(await open(key, sealed, aad))) as unknown;
}

export interface SplitKeys {
  /** Cifra e decifra: non lascia mai il browser. */
  encKey: CryptoKey;
  /** Prova di conoscere il segreto: è l'unica cosa che si manda al server. */
  accessKey: string;
}

/** Da un solo segreto due chiavi indipendenti: conoscendo l'una non si risale all'altra. */
export async function splitKey(
  secret: Bytes,
  domain: 'master' | 'recupero' | 'backup',
): Promise<SplitKeys> {
  const [encryption, access] = await Promise.all([
    hkdf(secret, `propass/${domain}/enc/v1`),
    hkdf(secret, `propass/${domain}/auth/v1`),
  ]);
  const encKey = await importAesKey(encryption);
  encryption.fill(0);
  return { encKey, accessKey: toBase64(access) };
}
