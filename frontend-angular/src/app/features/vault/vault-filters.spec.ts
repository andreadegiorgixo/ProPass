import { describe, expect, it } from 'vitest';

import { makePassword } from '../../testing/fixtures';
import { NO_FILTERS, applyFilters, foldersOf, parseTags, tagsOf } from './vault-filters';

const ITEMS = [
  makePassword(1, 'Banca', { preferita: true, cartella: 'Finanza', etichette: ['casa'] }),
  makePassword(2, 'Posta', { cartella: 'Lavoro', etichette: ['casa', 'ufficio'] }),
  makePassword(3, 'Blog'),
];

describe('filtri del vault', () => {
  it('senza filtri restituisce tutto', () => {
    expect(applyFilters(ITEMS, NO_FILTERS)).toHaveLength(3);
  });

  it('combina preferite, cartella ed etichetta', () => {
    const ids = (filters: Partial<typeof NO_FILTERS>) =>
      applyFilters(ITEMS, { ...NO_FILTERS, ...filters }).map((item) => item.id);
    expect(ids({ favoritesOnly: true })).toEqual([1]);
    expect(ids({ folder: 'Lavoro' })).toEqual([2]);
    expect(ids({ tag: 'casa' })).toEqual([1, 2]);
    expect(ids({ tag: 'casa', favoritesOnly: true, folder: 'Lavoro' })).toEqual([]);
  });

  it('elenca cartelle ed etichette senza doppioni', () => {
    expect(foldersOf(ITEMS)).toEqual(['Finanza', 'Lavoro']);
    expect(tagsOf(ITEMS)).toEqual(['casa', 'ufficio']);
  });

  it('legge le etichette scritte separate da virgole', () => {
    expect(parseTags(' casa, lavoro,,casa ,')).toEqual(['casa', 'lavoro']);
  });
});
