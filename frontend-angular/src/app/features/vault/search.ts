import { PasswordDto } from '../../core/api/models';

export type SearchFilter = 'tutto' | 'nome' | 'username' | 'link';

/** Ordine alfabetico per nome, senza distinguere maiuscole/minuscole né accenti; a parità, per id. */
export function byName(a: PasswordDto, b: PasswordDto): number {
  return a.nomePassword.localeCompare(b.nomePassword, 'it', { sensitivity: 'base' }) || a.id - b.id;
}

/** "Città" e "citta" si trovano a vicenda. */
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const FIELDS: Record<SearchFilter, readonly ('nomePassword' | 'username' | 'link')[]> = {
  tutto: ['nomePassword', 'username', 'link'],
  nome: ['nomePassword'],
  username: ['username'],
  link: ['link'],
};

/** La ricerca avviene qui, sulle voci decifrate: il server non vede né i dati né cosa si cerca. */
export function searchEntries(
  items: readonly PasswordDto[],
  term: string,
  filter: SearchFilter,
): readonly PasswordDto[] {
  const needle = fold(term.trim());
  if (needle === '') {
    return items;
  }
  return items.filter((item) => FIELDS[filter].some((field) => fold(item[field]).includes(needle)));
}
