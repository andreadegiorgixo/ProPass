import { Injectable, inject } from '@angular/core';
import { Observable, defer, from, switchMap } from 'rxjs';

import { PreferenceKind, PreferencesApi, SealedPreferences } from '../api/preferences-api';
import { AAD } from '../crypto/crypto';
import { VaultKeyring } from '../crypto/vault-keyring';

export type OpenPreferences = Partial<Record<PreferenceKind, unknown>>;

/** Le preferenze partono e arrivano cifrate con la chiave del vault. */
@Injectable({ providedIn: 'root' })
export class EncryptedPreferences {
  private readonly api = inject(PreferencesApi);
  private readonly keyring = inject(VaultKeyring);

  read(): Observable<OpenPreferences> {
    return this.api.read().pipe(switchMap((stored) => from(this.openAll(stored ?? {}))));
  }

  write(kind: PreferenceKind, value: object): Observable<void> {
    return defer(() => from(this.keyring.seal(value, AAD.preference(kind)))).pipe(
      switchMap((sealed) => this.api.write(kind, sealed)),
    );
  }

  private async openAll(stored: SealedPreferences): Promise<OpenPreferences> {
    const opened: OpenPreferences = {};
    for (const [kind, sealed] of Object.entries(stored)) {
      try {
        opened[kind as PreferenceKind] = await this.keyring.unseal(sealed, AAD.preference(kind));
      } catch {
        // Una preferenza illeggibile torna al predefinito: non vale la pena fermare tutto.
      }
    }
    return opened;
  }
}
