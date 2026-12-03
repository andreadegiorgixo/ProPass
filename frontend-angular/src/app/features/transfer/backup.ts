import { Injectable, inject } from '@angular/core';

import { UserError } from '../../core/api/api-error';
import { PasswordDto } from '../../core/api/models';
import { DEFAULT_KDF, KdfParams, acceptableKdf } from '../../core/crypto/argon2';
import { fromBase64, randomBytes, toBase64 } from '../../core/crypto/bytes';
import { AAD, Sealed, openJson, sealJson, splitKey } from '../../core/crypto/crypto';
import { KeyDerivation } from '../../core/crypto/key-derivation';
import { readContent } from '../vault/entry-codec';
import { ImportRow } from './table';

export const BACKUP_MIN_PASSWORD = 12;
export const BACKUP_MAX_ENTRIES = 20_000;
const FORMAT = 'propass-backup';

export interface BackupFile {
  formato: typeof FORMAT;
  versione: 1;
  creatoIl: string;
  sale: string;
  kdf: KdfParams;
  dati: Sealed;
}

/**
 * L'esportazione cifrata: un file JSON protetto da una password scelta per l'occasione. Si apre solo
 * con quella, anche su un altro account.
 */
@Injectable({ providedIn: 'root' })
export class Backup {
  private readonly derivation = inject(KeyDerivation);

  async create(items: readonly PasswordDto[], password: string): Promise<BackupFile> {
    const sale = toBase64(randomBytes(16));
    const key = await this.key(password, sale, DEFAULT_KDF);
    const voci = items.map((item) => ({
      nomePassword: item.nomePassword,
      password: item.password,
      link: item.link,
      username: item.username,
      note: item.note,
      preferita: item.preferita,
      cartella: item.cartella,
      etichette: item.etichette,
      dueFattori: item.dueFattori,
      passwordCambiataIl: item.passwordCambiataIl,
      storico: item.storico,
    }));
    return {
      formato: FORMAT,
      versione: 1,
      creatoIl: new Date().toISOString(),
      sale,
      kdf: DEFAULT_KDF,
      dati: await sealJson(key, { voci }, AAD.backup),
    };
  }

  /** Controlla che il testo abbia la forma di un backup, prima di chiedere la password. */
  parse(text: string): BackupFile {
    let file: Partial<BackupFile>;
    try {
      file = JSON.parse(text) as Partial<BackupFile>;
    } catch {
      throw new UserError('Il file non è un backup di YouPass.');
    }
    if (
      file?.formato !== FORMAT ||
      file.versione !== 1 ||
      typeof file.sale !== 'string' ||
      !file.kdf ||
      !acceptableKdf(file.kdf) ||
      typeof file.dati?.iv !== 'string' ||
      typeof file.dati.ct !== 'string'
    ) {
      throw new UserError('Il file non è un backup di YouPass, o viene da una versione diversa.');
    }
    return file as BackupFile;
  }

  async open(file: BackupFile, password: string): Promise<ImportRow[]> {
    let content: { voci?: unknown };
    try {
      const key = await this.key(password, file.sale, file.kdf);
      content = (await openJson(key, file.dati, AAD.backup)) as { voci?: unknown };
    } catch {
      throw new UserError('Password del backup errata, oppure file danneggiato.');
    }
    const entries = Array.isArray(content.voci) ? content.voci : [];
    if (entries.length === 0 || entries.length > BACKUP_MAX_ENTRIES) {
      throw new UserError('Il backup non contiene password importabili.');
    }
    return entries.map((raw, index) => {
      const entry = readContent(raw, new Date().toISOString().slice(0, 10));
      return {
        riga: index + 1,
        nomePassword: entry.nomePassword,
        link: entry.link,
        username: entry.username,
        password: entry.password,
        note: entry.note,
        extra: {
          preferita: entry.preferita,
          cartella: entry.cartella,
          etichette: entry.etichette,
          dueFattori: entry.dueFattori,
          passwordCambiataIl: entry.passwordCambiataIl,
          storico: entry.storico,
        },
      };
    });
  }

  private async key(password: string, sale: string, kdf: KdfParams): Promise<CryptoKey> {
    const secret = await this.derivation.derive({ password, salt: fromBase64(sale), kdf });
    const { encKey } = await splitKey(secret, 'backup');
    secret.fill(0);
    return encKey;
  }
}
