import { PasswordDto } from '../../core/api/models';

export interface VaultFilters {
  favoritesOnly: boolean;
  /** Stringa vuota = tutte. */
  folder: string;
  tag: string;
}

export const NO_FILTERS: VaultFilters = { favoritesOnly: false, folder: '', tag: '' };

export function applyFilters(
  items: readonly PasswordDto[],
  { favoritesOnly, folder, tag }: VaultFilters,
): PasswordDto[] {
  return items.filter(
    (item) =>
      (!favoritesOnly || item.preferita) &&
      (folder === '' || item.cartella === folder) &&
      (tag === '' || item.etichette.includes(tag)),
  );
}

const sorted = (values: Iterable<string>) =>
  [...new Set(values)].sort((a, b) => a.localeCompare(b, 'it', { sensitivity: 'base' }));

export function foldersOf(items: readonly PasswordDto[]): string[] {
  return sorted(items.flatMap((item) => (item.cartella ? [item.cartella] : [])));
}

export function tagsOf(items: readonly PasswordDto[]): string[] {
  return sorted(items.flatMap((item) => item.etichette));
}

/** "casa, lavoro,,casa" → ["casa", "lavoro"]. */
export function parseTags(text: string): string[] {
  return [
    ...new Set(
      text
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
    ),
  ];
}
