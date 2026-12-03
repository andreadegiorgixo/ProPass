import { PasswordDto, VoceDto } from '../core/api/models';
import { Argon2Job } from '../core/crypto/argon2';
import { Bytes, randomBytes, utf8 } from '../core/crypto/bytes';
import { AAD } from '../core/crypto/crypto';
import { KeyDerivation } from '../core/crypto/key-derivation';
import { VaultKeyring } from '../core/crypto/vault-keyring';

/** Al posto di Argon2id nei test: deterministica e immediata. Argon2id ha la sua prova a parte. */
class FastDerivation {
  async derive({ password, salt }: Argon2Job): Promise<Bytes> {
    const input = utf8(`${password.normalize('NFKC')}|${Array.from(salt).join(',')}`);
    return new Uint8Array(await crypto.subtle.digest('SHA-256', input));
  }
}

export const fastDerivation = { provide: KeyDerivation, useClass: FastDerivation };

export const openKeyring = (keyring: VaultKeyring) => keyring.open(randomBytes(32));

/** Come il server conserverebbe questa voce. */
export async function sealedEntry(keyring: VaultKeyring, item: PasswordDto): Promise<VoceDto> {
  const { id, uid, creazionePassword, eliminataIl, versione, violazioni: _, ...content } = item;
  return {
    id,
    uid,
    creazionePassword,
    eliminataIl,
    versione,
    dati: await keyring.seal(content, AAD.entry(uid)),
  };
}
