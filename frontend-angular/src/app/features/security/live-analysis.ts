import { Signal, computed, signal } from '@angular/core';

import { PasswordDto } from '../../core/api/models';
import { Score } from '../generator/generator';
import { Analysis, analyze } from './audit';
import { Scorer, loadScorer } from './strength';

/**
 * Analisi che segue il vault: si rifà quando le voci cambiano. I punteggi già calcolati si
 * tengono in memoria, così dopo una modifica si valuta solo la password nuova.
 */
export function liveAnalysis(items: Signal<readonly PasswordDto[]>): Signal<Analysis | null> {
  const scorer = signal<Scorer | null>(null);
  void loadScorer().then(
    (loaded) => {
      const cache = new Map<string, Score>();
      scorer.set((password, context) => {
        const key = JSON.stringify([password, context]);
        let score = cache.get(key);
        if (score === undefined) {
          score = loaded(password, context);
          cache.set(key, score);
        }
        return score;
      });
    },
    // Senza valutatore restano i trattini; la pagina Sicurezza spiega il problema.
    () => undefined,
  );

  return computed(() => {
    const score = scorer();
    return score ? analyze(items(), score) : null;
  });
}
