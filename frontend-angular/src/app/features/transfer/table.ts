import { UserError } from '../../core/api/api-error';
import { PasswordDto } from '../../core/api/models';

export const MAX_ROWS = 2000;
export const MAX_COLUMNS = 50;
/** Titoli o righe di servizio che possono stare sopra la tabella. */
export const HEADER_SEARCH = 10;

export interface Line {
  number: number;
  cells: string[];
}

export type Column = 'nome' | 'link' | 'username' | 'password' | 'note';

export const COLUMNS: readonly { value: Column; label: string }[] = [
  { value: 'nome', label: 'Nome' },
  { value: 'link', label: 'Link' },
  { value: 'username', label: 'Username' },
  { value: 'password', label: 'Password' },
  { value: 'note', label: 'Note' },
];

/** Quale colonna del file alimenta ogni campo; -1 = nessuna. */
export type Mapping = Record<Column, number>;

export type Preset = 'Bitwarden' | 'Chrome' | null;

export interface SourceTable {
  header: string[];
  lines: Line[];
  preset: Preset;
  mapping: Mapping;
  /** false: le colonne vanno indicate a mano. */
  recognized: boolean;
}

/** Ciò che una voce porta con sé oltre ai cinque campi: dai backup e da Bitwarden. */
export type Extra = Partial<
  Pick<
    PasswordDto,
    'preferita' | 'cartella' | 'etichette' | 'dueFattori' | 'storico' | 'passwordCambiataIl'
  >
>;

export interface ImportRow {
  /** Numero di riga nel file, come lo mostra Excel. */
  riga: number;
  nomePassword: string;
  link: string;
  username: string;
  password: string;
  note: string | null;
  extra?: Extra;
}

// Nomi di colonna riconosciuti, in ordine di preferenza: ProPass, italiano e le esportazioni di
// Chrome, Safari/Password di Apple, Firefox, Bitwarden, LastPass, 1Password e KeePass.
const NAMES: Record<Column, string[]> = {
  nome: ['nome', 'nomepassword', 'name', 'title', 'titolo', 'servizio', 'account'],
  link: ['link', 'url', 'loginuri', 'website', 'sitoweb', 'sito', 'uri', 'indirizzo'],
  username: [
    'username',
    'nomeutente',
    'utente',
    'loginusername',
    'loginname',
    'user',
    'login',
    'email',
    'mail',
  ],
  password: ['password', 'loginpassword', 'pwd', 'pass'],
  note: ['note', 'notes', 'nota', 'comments', 'commenti', 'extra'],
};

export const tooManyRows = (max = MAX_ROWS) =>
  new UserError(`Troppe righe: si possono importare al massimo ${max} password alla volta.`);

/** "Nome utente", "nome_utente" e "NOME UTENTE" diventano "nomeutente". */
export const simplify = (title: string) =>
  title
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

export function autoMapping(header: readonly string[]): Mapping {
  const titles = header.map(simplify);
  const find = (column: Column) => {
    for (const name of NAMES[column]) {
      const position = titles.indexOf(name);
      if (position >= 0) {
        return position;
      }
    }
    return -1;
  };
  return {
    nome: find('nome'),
    link: find('link'),
    username: find('username'),
    password: find('password'),
    note: find('note'),
  };
}

function presetOf(header: readonly string[]): Preset {
  const titles = header.map(simplify);
  if (titles.includes('loginpassword') && titles.includes('loginuri')) {
    return 'Bitwarden';
  }
  const chrome = ['name', 'url', 'username', 'password'];
  return titles.length <= 5 && chrome.every((title) => titles.includes(title)) ? 'Chrome' : null;
}

/**
 * Vale il primo foglio con un'intestazione riconoscibile. Se non ce n'è nessuno si propone la
 * prima riga con almeno due colonne, da abbinare a mano.
 */
export function findTable(sheets: readonly Line[][]): SourceTable {
  for (const lines of sheets) {
    for (let index = 0; index < Math.min(lines.length, HEADER_SEARCH); index++) {
      const mapping = autoMapping(lines[index]!.cells);
      const found = Object.values(mapping).filter((position) => position >= 0).length;
      if (mapping.password >= 0 && found > 1) {
        return table(lines, index, mapping, true);
      }
    }
  }
  for (const lines of sheets) {
    const index = lines.findIndex((line) => line.cells.filter((cell) => cell.trim()).length > 1);
    if (index >= 0 && index < HEADER_SEARCH) {
      return table(lines, index, autoMapping(lines[index]!.cells), false);
    }
  }
  throw new UserError(
    'Non trovo l’intestazione. La prima riga deve avere i nomi delle colonne: Nome, Link, Username, Password, Note.',
  );
}

function table(
  lines: readonly Line[],
  index: number,
  mapping: Mapping,
  recognized: boolean,
): SourceTable {
  const header = lines[index]!.cells.map((cell) => cell.trim());
  const data = lines.slice(index + 1);
  if (data.length === 0) {
    throw new UserError('Sotto l’intestazione non ci sono righe da importare.');
  }
  if (data.length > MAX_ROWS) {
    throw tooManyRows();
  }
  return { header, lines: data, preset: presetOf(header), mapping, recognized };
}

export function rowsFrom(source: SourceTable, mapping: Mapping): ImportRow[] {
  const titles = source.header.map(simplify);
  const folder = source.preset === 'Bitwarden' ? titles.indexOf('folder') : -1;
  const favorite = source.preset === 'Bitwarden' ? titles.indexOf('favorite') : -1;
  return source.lines.map((line) => {
    const cell = (position: number) => (position < 0 ? '' : (line.cells[position] ?? ''));
    const row = clean({
      riga: line.number,
      nomePassword: cell(mapping.nome),
      link: cell(mapping.link),
      username: cell(mapping.username),
      password: cell(mapping.password),
      note: cell(mapping.note),
    });
    const extra: Extra = {
      ...(cell(folder).trim() ? { cartella: cell(folder).trim() } : {}),
      ...(cell(favorite).trim() === '1' ? { preferita: true } : {}),
    };
    return Object.keys(extra).length > 0 ? { ...row, extra } : row;
  });
}

/** Spazi ai bordi via da tutto tranne che dalla password, dove possono farne parte. */
export function clean(row: ImportRow): ImportRow {
  const link = row.link.trim();
  const note = row.note?.trim() ?? '';
  return {
    ...row,
    // Firefox, per esempio, non esporta un nome: si usa il dominio del link.
    nomePassword: row.nomePassword.trim() || domainOf(link),
    link,
    username: row.username.trim(),
    note: note === '' ? null : note,
  };
}

const SCHEME = /^[a-z][a-z0-9+.-]*:\/\//;

function domainOf(link: string): string {
  const rest = link.toLowerCase().replace(SCHEME, '').split(/[/?#]/, 1)[0]!;
  const host = rest.slice(rest.lastIndexOf('@') + 1).split(':', 1)[0]!;
  return host.replace(/^www\./, '');
}

/** Titoli del file che non finiranno in nessun campo. */
export function ignoredColumns(source: SourceTable, mapping: Mapping): string[] {
  const used = new Set(Object.values(mapping));
  const known = source.preset === 'Bitwarden' ? ['creatail', 'folder', 'favorite'] : ['creatail'];
  return source.header.filter(
    (title, index) => title !== '' && !used.has(index) && !known.includes(simplify(title)),
  );
}

/** Due voci sono "la stessa" se coincidono nome, link e username (maiuscole a parte). */
export function sameEntryKey(entry: {
  nomePassword: string;
  link: string;
  username: string;
}): string {
  const address = entry.link
    .trim()
    .toLowerCase()
    .replace(SCHEME, '')
    .replace(/^www\./, '')
    .replace(/\/+$/, '');
  return JSON.stringify([
    entry.nomePassword.trim().toLowerCase(),
    address,
    entry.username.trim().toLowerCase(),
  ]);
}
