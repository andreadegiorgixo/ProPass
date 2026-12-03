import { PasswordDto } from '../../core/api/models';
import { monthKey } from './stats';

export interface Trends {
  /** "lug", "ago"…: dal mese più vecchio a quello in corso. */
  labels: string[];
  /** Password del vault già esistenti alla fine di ogni mese. */
  total: number[];
  /** Password aggiunte nel mese. */
  added: number[];
  /** Cambi di password nel mese, presi dalla cronologia. */
  changed: number[];
}

/** Andamento degli ultimi mesi, calcolato sulle voci presenti ora nel vault. */
export function trends(items: readonly PasswordDto[], now = new Date(), count = 8): Trends {
  const months = Array.from(
    { length: count },
    (_, index) => new Date(now.getFullYear(), now.getMonth() - (count - 1 - index), 1),
  );
  const keys = months.map(monthKey);
  const created = items.map((item) => item.creazionePassword.slice(0, 7));
  const changes = items.flatMap((item) =>
    item.storico.map((old) => monthKey(new Date(old.sostituitaIl))),
  );
  return {
    labels: months.map((month) => month.toLocaleDateString('it-IT', { month: 'short' })),
    total: keys.map((key) => created.filter((month) => month <= key).length),
    added: keys.map((key) => created.filter((month) => month === key).length),
    changed: keys.map((key) => changes.filter((month) => month === key).length),
  };
}
