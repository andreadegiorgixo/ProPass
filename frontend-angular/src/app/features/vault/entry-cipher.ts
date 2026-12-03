import { Injectable, inject } from '@angular/core';

import { PasswordDto, VoceDto } from '../../core/api/models';
import { AAD, Sealed } from '../../core/crypto/crypto';
import { VaultKeyring } from '../../core/crypto/vault-keyring';
import { Breaches, EntryContent, readContent, toEntry } from './entry-codec';

/** Chiude e apre i blocchi delle voci con la chiave del vault. */
@Injectable({ providedIn: 'root' })
export class EntryCipher {
  private readonly keyring = inject(VaultKeyring);

  seal(uid: string, content: EntryContent): Promise<Sealed> {
    return this.keyring.seal(content, AAD.entry(uid));
  }

  async open(voce: VoceDto, breaches: Breaches): Promise<PasswordDto> {
    const raw = await this.keyring.unseal(voce.dati, AAD.entry(voce.uid));
    return toEntry(voce, readContent(raw, voce.creazionePassword), breaches);
  }

  openAll(voci: readonly VoceDto[], breaches: Breaches): Promise<PasswordDto[]> {
    return Promise.all(voci.map((voce) => this.open(voce, breaches)));
  }
}
