import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom, forkJoin } from 'rxjs';

import { errorMessage } from '../../core/api/api-error';
import { PasswordDto } from '../../core/api/models';
import { VaultService } from '../vault/vault-service';
import { analyze } from './audit';
import { checkBreaches, pwnedCount } from './breach-check';
import { Scorer, loadScorer } from './strength';

/** Vault completo e sua analisi, per le pagine Panoramica, Sicurezza e Revisione. */
@Injectable()
export class SecurityStore {
  private readonly vault = inject(VaultService);
  private readonly destroyRef = inject(DestroyRef);

  readonly items = signal<PasswordDto[] | null>(null);
  readonly checkedAt = signal<string | null>(null);
  readonly error = signal('');
  readonly checking = signal(false);
  /** Password per cui l'ultimo controllo non ha avuto risposta. */
  readonly unanswered = signal(0);
  readonly checkError = signal('');
  private readonly scorer = signal<Scorer | null>(null);

  /** null finché non ci sono sia le password sia il valutatore. */
  readonly analysis = computed(() => {
    const items = this.items();
    const scorer = this.scorer();
    return items && scorer ? analyze(items, scorer) : null;
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.error.set('');
    void loadScorer().then(
      (scorer) => this.scorer.set(scorer),
      () => this.error.set("Non riusciamo a caricare l'analisi. Ricarica la pagina."),
    );
    forkJoin([this.vault.listAll(), this.vault.lastBreachCheck()])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ([items, last]) => {
          this.items.set(items);
          this.checkedAt.set(last.controllateIl);
        },
        error: (error: unknown) =>
          this.error.set(errorMessage(error, 'Non riusciamo a leggere le tue password.')),
      });
  }

  async check(lookup: (password: string) => Promise<number> = pwnedCount): Promise<void> {
    const items = this.items();
    if (!items || this.checking()) {
      return;
    }
    this.checking.set(true);
    this.checkError.set('');
    try {
      const { results, failed } = await checkBreaches(items, lookup);
      this.unanswered.set(failed);
      if (results.length > 0 || items.length === 0) {
        const saved = await firstValueFrom(this.vault.saveBreachResults(results));
        this.checkedAt.set(saved.controllateIl);
        const byId = new Map(results.map((result) => [result.id, result.violazioni]));
        this.items.update(
          (list) =>
            list?.map((item) =>
              byId.has(item.id) ? { ...item, violazioni: byId.get(item.id)! } : item,
            ) ?? null,
        );
      }
    } catch (error) {
      this.checkError.set(errorMessage(error, "Non è stato possibile salvare l'esito."));
    } finally {
      this.checking.set(false);
    }
  }
}
