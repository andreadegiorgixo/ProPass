import { describe, expect, it } from 'vitest';

import { makePassword } from '../../testing/fixtures';
import { analyze, reviewQueue } from './audit';
import { loadScorer } from './strength';
import type { Score } from '../generator/generator';

const NOW = Date.parse('2026-12-03T00:00:00Z');
const scorer = (password: string): Score => (password.length < 8 ? 1 : 4);

const ITEMS = [
  makePassword(1, 'Banca', { password: 'lunga-e-unica-123', dueFattori: true }),
  makePassword(2, 'Posta', { password: 'corta', dueFattori: true }),
  makePassword(3, 'Blog', { password: 'ripetuta-2026', passwordCambiataIl: '2024-01-01' }),
  makePassword(4, 'Shop', { password: 'ripetuta-2026', violazioni: 12 }),
  makePassword(5, 'Forum', { password: 'altra-unica-456', violazioni: 0 }),
];

describe('analisi di sicurezza', () => {
  const analysis = analyze(ITEMS, scorer, NOW);

  it('conta ogni problema', () => {
    expect(analysis.counts).toEqual({
      total: 5,
      compromised: 1,
      weak: 1,
      reused: 2,
      old: 1,
      no2fa: 3,
    });
    expect(analysis.reusedGroups).toEqual([[3, 4]]);
    expect(analysis.distribution).toEqual([0, 1, 0, 0, 4]);
  });

  it('calcola un punteggio tra 0 e 100', () => {
    // Penalità: 0 (Banca) + 0.7 (Posta) + 0.8 (Blog) + 1 (Shop) + 0.1 (Forum) = 2.6 su 5.
    expect(analysis.health).toBe(48);
    expect(analyze([], scorer, NOW).health).toBe(100);
  });

  it('mette in coda le voci più gravi e ignora quelle senza sola 2FA', () => {
    expect(reviewQueue(ITEMS, analysis)).toEqual([4, 2, 3]);
  });

  it('con il vero valutatore una password comune è debole', async () => {
    const real = await loadScorer();
    expect(real('password1')).toBeLessThan(3);
    expect(real('kv9!Qz#2mLp@7rTx')).toBe(4);
  });
});
