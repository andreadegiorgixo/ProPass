import { Injectable } from '@angular/core';

import { Argon2Job, runArgon2 } from './argon2';
import { Bytes } from './bytes';

/** Argon2id fuori dal thread della pagina. Il worker si butta subito: libera la memoria usata. */
@Injectable({ providedIn: 'root' })
export class KeyDerivation {
  derive(job: Argon2Job): Promise<Bytes> {
    // Senza worker (nei test) il calcolo è lo stesso, solo sul thread principale.
    if (typeof Worker === 'undefined') {
      return runArgon2(job);
    }
    return new Promise<Bytes>((resolve, reject) => {
      const worker = new Worker(new URL('./argon2.worker', import.meta.url), { type: 'module' });
      const fail = () => {
        worker.terminate();
        reject(new Error('Derivazione della chiave non riuscita'));
      };
      worker.onerror = fail;
      worker.onmessage = ({ data }: MessageEvent<{ key: Bytes | null }>) => {
        if (!data.key) {
          fail();
          return;
        }
        worker.terminate();
        resolve(data.key);
      };
      worker.postMessage(job);
    });
  }
}
