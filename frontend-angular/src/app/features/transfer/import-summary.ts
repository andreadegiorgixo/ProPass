import { PreviewRow, RowState, Strategy } from './import-engine';

export type Counts = Record<RowState, number>;

export function countRows(rows: readonly PreviewRow[]): Counts {
  const counts: Counts = { NUOVA: 0, DIVERSA: 0, IDENTICA: 0, ERRORE: 0 };
  for (const row of rows) {
    counts[row.stato]++;
  }
  return counts;
}

/** Quante voci cambieranno il vault con la scelta fatta sui duplicati. */
export function changesFor(counts: Counts, strategy: Strategy): number {
  return counts.NUOVA + (strategy === 'SALTA' ? 0 : counts.DIVERSA);
}

// Prima ciò che richiede attenzione; a parità di stato resta l'ordine del file.
const ORDER: Record<RowState, number> = { ERRORE: 0, DIVERSA: 1, NUOVA: 2, IDENTICA: 3 };

export function byAttention(rows: readonly PreviewRow[]): PreviewRow[] {
  return [...rows].sort((a, b) => ORDER[a.stato] - ORDER[b.stato] || a.riga - b.riga);
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function outcomeText(added: number, updated: number, skipped: number): string {
  return [
    plural(added, 'password aggiunta', 'password aggiunte'),
    plural(updated, 'aggiornata', 'aggiornate'),
    plural(skipped, 'saltata', 'saltate'),
  ].join(', ');
}
