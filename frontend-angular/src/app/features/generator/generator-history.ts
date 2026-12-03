import { Injectable, signal } from '@angular/core';

const LIMIT = 10;

/**
 * Ultime password generate che l'utente ha copiato o usato. Solo in memoria: nulla finisce su
 * disco o sul server, e la cornice della sessione la svuota quando si esce.
 * Sta nella radice perché serve anche al pannello, che vive in un overlay fuori dalla cornice.
 */
@Injectable({ providedIn: 'root' })
export class GeneratorHistory {
  private readonly list = signal<readonly string[]>([]);
  readonly entries = this.list.asReadonly();

  add(value: string): void {
    this.list.update((entries) =>
      [value, ...entries.filter((entry) => entry !== value)].slice(0, LIMIT),
    );
  }

  clear(): void {
    this.list.set([]);
  }
}
