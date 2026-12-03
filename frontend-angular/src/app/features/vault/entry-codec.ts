import { PasswordDto, PasswordInput, PasswordStoricoDto, VoceDto } from '../../core/api/models';
import { today } from '../../shared/download';

/** Quante password sostituite si conservano per ogni voce. */
export const HISTORY_SIZE = 10;

export const LIMITS = {
  name: 255,
  username: 255,
  link: 1000,
  note: 1000,
  passwordBytes: 1000,
  folder: 100,
  tag: 50,
  tags: 30,
} as const;

/** Ciò che sta dentro il blocco cifrato di una voce. */
export interface EntryContent {
  nomePassword: string;
  password: string;
  link: string;
  username: string;
  note: string | null;
  preferita: boolean;
  cartella: string | null;
  etichette: string[];
  dueFattori: boolean;
  passwordCambiataIl: string;
  storico: PasswordStoricoDto[];
  passwordId: string;
}

/** Esiti del controllo violazioni: preferenza cifrata "violazioni", per identificativo di password. */
export interface Breaches {
  controllateIl: string | null;
  esiti: Record<string, number>;
}

export const NO_BREACHES: Breaches = { controllateIl: null, esiti: {} };

export function readBreaches(stored: unknown): Breaches {
  const source = record(stored);
  const esiti: Record<string, number> = {};
  for (const [id, count] of Object.entries(record(source['esiti']))) {
    if (typeof count === 'number') {
      esiti[id] = count;
    }
  }
  const when = source['controllateIl'];
  return { controllateIl: typeof when === 'string' ? when : null, esiti };
}

/** Quello che si decifra può venire da una versione precedente: ciò che manca prende il predefinito. */
export function readContent(raw: unknown, createdOn: string): EntryContent {
  const source = record(raw);
  const history = Array.isArray(source['storico']) ? source['storico'] : [];
  const tags = Array.isArray(source['etichette']) ? source['etichette'] : [];
  return {
    nomePassword: text(source['nomePassword']),
    password: text(source['password']),
    link: text(source['link']),
    username: text(source['username']),
    note: text(source['note']) || null,
    preferita: source['preferita'] === true,
    cartella: text(source['cartella']) || null,
    etichette: tags.filter((tag): tag is string => typeof tag === 'string'),
    dueFattori: source['dueFattori'] === true,
    passwordCambiataIl: text(source['passwordCambiataIl']) || createdOn,
    storico: history
      .map(record)
      .map((old) => ({ password: text(old['password']), sostituitaIl: text(old['sostituitaIl']) }))
      .filter((old) => old.password !== ''),
    passwordId: text(source['passwordId']) || crypto.randomUUID(),
  };
}

export function toEntry(voce: VoceDto, content: EntryContent, breaches: Breaches): PasswordDto {
  return {
    ...content,
    id: voce.id,
    uid: voce.uid,
    creazionePassword: voce.creazionePassword,
    eliminataIl: voce.eliminataIl,
    versione: voce.versione,
    violazioni: breaches.esiti[content.passwordId] ?? null,
  };
}

/** Cronologia e data che una voce nuova porta con sé, per esempio da un backup. */
export interface Restored {
  storico?: PasswordStoricoDto[];
  passwordCambiataIl?: string;
}

/**
 * Il contenuto da cifrare: i campi non indicati restano com'erano; se la password cambia, quella
 * di prima entra nella cronologia e l'esito del controllo violazioni non vale più.
 */
export function buildContent(
  input: PasswordInput,
  previous: PasswordDto | null,
  restored: Restored = {},
  now: Date = new Date(),
): EntryContent {
  const changed = !!previous && previous.password !== input.password;
  const history = previous?.storico ?? restored.storico ?? [];
  return {
    nomePassword: input.nomePassword,
    password: input.password,
    link: input.link,
    username: input.username,
    note: input.note,
    preferita: input.preferita ?? previous?.preferita ?? false,
    cartella:
      input.cartella === undefined
        ? (previous?.cartella ?? null)
        : input.cartella.trim().slice(0, LIMITS.folder) || null,
    etichette:
      input.etichette === undefined ? (previous?.etichette ?? []) : cleanTags(input.etichette),
    dueFattori: input.dueFattori ?? previous?.dueFattori ?? false,
    passwordCambiataIl:
      previous && !changed
        ? previous.passwordCambiataIl
        : (restored.passwordCambiataIl ?? today(now)),
    storico: (changed
      ? [{ password: previous.password, sostituitaIl: now.toISOString() }, ...history]
      : history
    ).slice(0, HISTORY_SIZE),
    passwordId: previous && !changed ? previous.passwordId : crypto.randomUUID(),
  };
}

function cleanTags(tags: readonly string[]): string[] {
  const clean = tags
    .map((tag) =>
      tag
        .replace(/[\r\n]+/g, ' ')
        .trim()
        .slice(0, LIMITS.tag),
    )
    .filter(Boolean);
  return [...new Set(clean)].slice(0, LIMITS.tags);
}

/** Cosa impedisce di salvare una voce; lista vuota = va bene. */
export function entryProblems(entry: {
  nomePassword: string;
  link: string;
  username: string;
  password: string;
  note: string | null;
}): string[] {
  const problems: string[] = [];
  const check = (value: string, max: number, missing: string, long: string) => {
    if (value === '') {
      problems.push(missing);
    } else if (length(value) > max) {
      problems.push(`${long} (massimo ${max} caratteri)`);
    }
  };
  check(entry.nomePassword, LIMITS.name, 'Manca il nome', 'Nome troppo lungo');
  check(entry.link, LIMITS.link, 'Manca il link', 'Link troppo lungo');
  check(entry.username, LIMITS.username, 'Manca lo username', 'Username troppo lungo');
  if (entry.password === '') {
    problems.push('Manca la password');
  } else if (new TextEncoder().encode(entry.password).length > LIMITS.passwordBytes) {
    problems.push(`Password troppo lunga (massimo ${LIMITS.passwordBytes} caratteri)`);
  }
  if (entry.note !== null && length(entry.note) > LIMITS.note) {
    problems.push(`Note troppo lunghe (massimo ${LIMITS.note} caratteri)`);
  }
  return problems;
}

/** Caratteri veri: un'emoji vale 1. */
const length = (value: string) => [...value].length;

const record = (value: unknown) =>
  (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;

const text = (value: unknown) => (typeof value === 'string' ? value : '');
