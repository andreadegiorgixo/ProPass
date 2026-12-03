import { PasswordDto } from '../../core/api/models';
import { IconName } from '../../shared/ui/icon';
import { Analysis } from './audit';

export interface StatCard {
  icon: IconName;
  /** Le stesse sfumature delle tessere delle password, più il limone. */
  tone: 'primary' | 'mid' | 'tint' | 'accent';
  label: string;
  value: string;
  /** Il dettaglio accanto all'etichetta. */
  note: string;
  kind: 'good' | 'bad' | 'neutral';
  /** Dove porta il riquadro, se porta da qualche parte. */
  link: string | null;
}

/** "yyyy-MM" nell'ora locale, come le date di creazione delle voci. */
export function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/** Quota sul totale: una presenza piccolissima non diventa "0%". */
export function share(count: number, total: number): string {
  if (count === 0 || total === 0) {
    return '0%';
  }
  const percent = Math.round((count / total) * 100);
  return percent === 0 ? '<1%' : `${percent}%`;
}

/** I quattro numeri in cima alle pagine. Finché l'analisi non è pronta, al loro posto c'è "…". */
export function statCards(
  items: readonly PasswordDto[],
  analysis: Analysis | null,
  now = new Date(),
): StatCard[] {
  const total = items.length;
  const month = monthKey(now);
  const added = items.filter((item) => item.creazionePassword.startsWith(month)).length;
  const unchecked = items.filter((item) => item.violazioni === null).length;
  const compromised = items.filter((item) => (item.violazioni ?? 0) > 0).length;

  const problem = (count: number | undefined) =>
    count === undefined
      ? { value: '…', note: '', kind: 'neutral' as const }
      : {
          value: String(count),
          note: share(count, total),
          kind: count > 0 ? ('bad' as const) : ('good' as const),
        };

  return [
    {
      icon: 'key',
      tone: 'primary',
      label: 'Password',
      value: String(total),
      note: added > 0 ? `+${added} nel mese` : '',
      kind: 'good',
      link: null,
    },
    {
      icon: 'alert',
      tone: 'accent',
      label: 'Deboli',
      ...problem(analysis?.counts.weak),
      link: '/sicurezza',
    },
    {
      icon: 'copy',
      tone: 'mid',
      label: 'Riutilizzate',
      ...problem(analysis?.counts.reused),
      link: '/sicurezza',
    },
    {
      icon: 'shield',
      tone: 'tint',
      label: 'Compromesse',
      // Senza un controllo non si può dire "zero": lo si dichiara.
      ...(total > 0 && unchecked === total
        ? { value: '—', note: 'Controlla', kind: 'neutral' as const }
        : unchecked > 0 && compromised === 0
          ? { value: '0', note: `${unchecked} da controllare`, kind: 'neutral' as const }
          : problem(compromised)),
      link: '/sicurezza',
    },
  ];
}
