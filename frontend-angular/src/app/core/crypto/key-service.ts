import { Injectable, inject } from '@angular/core';

import { UserError } from '../api/api-error';
import { DEFAULT_KDF, KdfParams } from './argon2';
import { Bytes, fromBase64, randomBytes, toBase64 } from './bytes';
import { AAD, Sealed, SplitKeys, open, seal, splitKey } from './crypto';
import { KeyDerivation } from './key-derivation';
import { formatRecoveryKey, parseRecoveryKey } from './recovery-format';

/** La chiave del vault non si apre: password (o chiave di recupero) sbagliata. */
export class WrongPasswordError extends UserError {
  constructor(message = 'Password non corretta.') {
    super(message);
  }
}

/** Tutto ciò che il server conserva per una password principale. */
export interface Credentials {
  /** La chiave di accesso: il server ne salva solo l'hash. */
  password: string;
  sale: string;
  kdf: KdfParams;
  chiaveVault: Sealed;
}

export interface Recovery {
  /** La chiave da mostrare una volta sola: al server non va. */
  display: string;
  chiaveRecupero: string;
  chiaveVaultRecupero: Sealed;
}

/**
 * Lo schema delle chiavi. La chiave del vault è casuale e non cambia mai; la si conserva avvolta
 * due volte, con la chiave ricavata dalla password principale e con la chiave di recupero.
 */
@Injectable({ providedIn: 'root' })
export class KeyService {
  private readonly derivation = inject(KeyDerivation);

  async derive(password: string, sale: string, kdf: KdfParams): Promise<SplitKeys> {
    const secret = await this.derivation.derive({ password, salt: fromBase64(sale), kdf });
    const keys = await splitKey(secret, 'master');
    secret.fill(0);
    return keys;
  }

  newVaultKey(): Bytes {
    return randomBytes(32);
  }

  async createCredentials(password: string, vaultKey: Bytes): Promise<Credentials> {
    const sale = toBase64(randomBytes(16));
    const { encKey, accessKey } = await this.derive(password, sale, DEFAULT_KDF);
    return {
      password: accessKey,
      sale,
      kdf: DEFAULT_KDF,
      chiaveVault: await seal(encKey, vaultKey, AAD.masterVaultKey),
    };
  }

  async createRecovery(vaultKey: Bytes): Promise<Recovery> {
    const secret = randomBytes(32);
    const { encKey, accessKey } = await splitKey(secret, 'recupero');
    const display = formatRecoveryKey(secret);
    secret.fill(0);
    return {
      display,
      chiaveRecupero: accessKey,
      chiaveVaultRecupero: await seal(encKey, vaultKey, AAD.recoveryVaultKey),
    };
  }

  /** null = il testo non ha la forma di una chiave di recupero. */
  async readRecoveryKey(text: string): Promise<SplitKeys | null> {
    const secret = parseRecoveryKey(text);
    if (!secret) {
      return null;
    }
    const keys = await splitKey(secret, 'recupero');
    secret.fill(0);
    return keys;
  }

  openVaultKey(encKey: CryptoKey, sealed: Sealed): Promise<Bytes> {
    return unwrap(encKey, sealed, AAD.masterVaultKey);
  }

  openWithRecovery(encKey: CryptoKey, sealed: Sealed): Promise<Bytes> {
    return unwrap(encKey, sealed, AAD.recoveryVaultKey);
  }
}

async function unwrap(key: CryptoKey, sealed: Sealed, aad: string): Promise<Bytes> {
  try {
    return await open(key, sealed, aad);
  } catch {
    throw new WrongPasswordError();
  }
}
