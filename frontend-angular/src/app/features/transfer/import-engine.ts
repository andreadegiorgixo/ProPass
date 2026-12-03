import { PasswordDto } from '../../core/api/models';
import { entryProblems } from '../vault/entry-codec';
import { ImportPlan, ImportedEntry } from '../vault/vault-service';
import { ImportRow, sameEntryKey } from './table';

export type RowState = 'NUOVA' | 'DIVERSA' | 'IDENTICA' | 'ERRORE';
export type Strategy = 'SALTA' | 'AGGIORNA' | 'AGGIUNGI';

export interface PreviewRow extends ImportRow {
  stato: RowState;
  errore: string | null;
}

export interface Planned {
  plan: ImportPlan;
  aggiunte: number;
  aggiornate: number;
  saltate: number;
}

interface Known {
  password: string;
  note: string | null;
  /** La voce salvata, oppure quella che si sta per aggiungere. */
  target: { saved: PasswordDto } | { pending: ImportedEntry } | null;
}

/** Ciò che c'è già: il vault e le righe precedenti dello stesso file. */
class Archive {
  private readonly entries = new Map<string, Known[]>();

  constructor(existing: readonly PasswordDto[]) {
    for (const item of existing) {
      this.add(item, { password: item.password, note: item.note, target: { saved: item } });
    }
  }

  state(row: ImportRow): RowState {
    const same = this.entries.get(sameEntryKey(row));
    if (!same) {
      return 'NUOVA';
    }
    const identical = same.some(
      (known) => known.password === row.password && comparable(known.note) === comparable(row.note),
    );
    return identical ? 'IDENTICA' : 'DIVERSA';
  }

  first(row: ImportRow): Known {
    return this.entries.get(sameEntryKey(row))![0]!;
  }

  add(entry: { nomePassword: string; link: string; username: string }, known: Known): void {
    const key = sameEntryKey(entry);
    const list = this.entries.get(key);
    if (list) {
      list.push(known);
    } else {
      this.entries.set(key, [known]);
    }
  }
}

const comparable = (note: string | null) => (note ?? '').trim().replaceAll('\r\n', '\n');

const problemOf = (row: ImportRow): string | null => entryProblems(row).join('. ') || null;

/** Che cosa succederebbe a ogni riga. Non salva niente. */
export function previewRows(
  rows: readonly ImportRow[],
  existing: readonly PasswordDto[],
): PreviewRow[] {
  const archive = new Archive(existing);
  return rows.map((row) => {
    const errore = problemOf(row);
    if (errore) {
      return { ...row, stato: 'ERRORE', errore };
    }
    const stato = archive.state(row);
    if (stato === 'NUOVA') {
      // Così una riga ripetuta più sotto nel file viene riconosciuta.
      archive.add(row, { password: row.password, note: row.note, target: null });
    }
    return { ...row, stato, errore: null };
  });
}

export function planImport(
  rows: readonly ImportRow[],
  strategy: Strategy,
  existing: readonly PasswordDto[],
): Planned {
  const archive = new Archive(existing);
  const added: ImportedEntry[] = [];
  const updated = new Map<number, ImportPlan['aggiornate'][number]>();
  let aggiornate = 0;
  let saltate = 0;

  for (const row of rows) {
    if (problemOf(row)) {
      continue;
    }
    const state = archive.state(row);
    if (state === 'IDENTICA' || (state === 'DIVERSA' && strategy === 'SALTA')) {
      saltate++;
    } else if (state === 'DIVERSA' && strategy === 'AGGIORNA') {
      const known = archive.first(row);
      const target = known.target!;
      if ('saved' in target) {
        const { id, nomePassword, link, username, versione } = target.saved;
        updated.set(id, {
          id,
          input: { nomePassword, link, username, password: row.password, note: row.note, versione },
        });
      } else {
        const pending = target.pending;
        if (pending.password !== row.password) {
          pending.storico = [
            { password: pending.password, sostituitaIl: new Date().toISOString() },
            ...(pending.storico ?? []),
          ];
        }
        pending.password = row.password;
        pending.note = row.note;
      }
      known.password = row.password;
      known.note = row.note;
      aggiornate++;
    } else {
      const { nomePassword, link, username, password, note, extra } = row;
      const entry: ImportedEntry = {
        nomePassword,
        link,
        username,
        password,
        note,
        ...extra,
        cartella: extra?.cartella ?? '',
      };
      added.push(entry);
      archive.add(row, { password, note, target: { pending: entry } });
    }
  }
  return {
    plan: { nuove: added, aggiornate: [...updated.values()] },
    aggiunte: added.length,
    aggiornate,
    saltate,
  };
}
