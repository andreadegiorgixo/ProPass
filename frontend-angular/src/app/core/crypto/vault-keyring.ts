import { Injectable, signal } from '@angular/core';

import { Bytes } from './bytes';
import { Sealed, importAesKey, openJson, sealJson } from './crypto';

/**
 * La chiave del vault mentre YouPass è aperto: solo in memoria e non estraibile. Si butta al
 * blocco e all'uscita; ricaricando la pagina sparisce da sé.
 */
@Injectable({ providedIn: 'root' })
export class VaultKeyring {
  private key: CryptoKey | null = null;
  private generation = 0;
  readonly ready = signal(false);

  /** I byte restano di chi chiama, che li azzera quando ha finito. */
  async open(raw: Bytes): Promise<void> {
    const generation = this.generation;
    const key = await importAesKey(raw);
    // Un blocco arrivato nel frattempo vince.
    if (generation === this.generation) {
      this.key = key;
      this.ready.set(true);
    }
  }

  clear(): void {
    this.generation++;
    this.key = null;
    this.ready.set(false);
  }

  seal(value: unknown, aad: string): Promise<Sealed> {
    return this.use((key) => sealJson(key, value, aad));
  }

  unseal(sealed: Sealed, aad: string): Promise<unknown> {
    return this.use((key) => openJson(key, sealed, aad));
  }

  private use<T>(action: (key: CryptoKey) => Promise<T>): Promise<T> {
    return this.key ? action(this.key) : Promise.reject(new Error('Il vault è bloccato'));
  }
}
