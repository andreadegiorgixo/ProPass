import { axisTop } from '../../shared/ui/area-chart';
import { makePassword } from '../../testing/fixtures';
import { share, statCards } from './stats';
import { trends } from './trends';

const NOW = new Date(2026, 11, 3);

describe('numeri in cima alle pagine', () => {
  it('mostra il totale e quante sono nuove nel mese', () => {
    const items = [
      makePassword(1, 'Voce 1', { creazionePassword: '2026-12-01' }),
      makePassword(2, 'Voce 2', { creazionePassword: '2026-05-10' }),
    ];
    const [saved, weak] = statCards(items, null, NOW);
    expect(saved).toMatchObject({ value: '2', note: '+1 nel mese' });
    // Senza analisi non si inventa uno zero.
    expect(weak).toMatchObject({ value: '…', note: '' });
  });

  it('senza controllo delle violazioni non dichiara zero compromesse', () => {
    const cards = statCards([makePassword(1, 'Voce 1', { violazioni: null })], null, NOW);
    expect(cards[3]).toMatchObject({ value: '—', note: 'Controlla' });
  });

  it('segnala le compromesse trovate', () => {
    const items = [
      makePassword(1, 'Voce 1', { violazioni: 12 }),
      makePassword(2, 'Voce 2', { violazioni: 0 }),
    ];
    expect(statCards(items, null, NOW)[3]).toMatchObject({ value: '1', note: '50%', kind: 'bad' });
  });

  it('una quota piccolissima non diventa 0%', () => {
    expect(share(1, 1000)).toBe('<1%');
    expect(share(0, 1000)).toBe('0%');
    expect(share(0, 0)).toBe('0%');
  });
});

describe('andamento', () => {
  it('conta per mese le password presenti, le aggiunte e i cambi', () => {
    const items = [
      makePassword(1, 'Voce 1', { creazionePassword: '2025-01-15', storico: [] }),
      makePassword(2, 'Voce 2', {
        creazionePassword: '2026-11-20',
        storico: [{ password: 'vecchia-di-prova', sostituitaIl: '2026-12-02T10:00:00.000Z' }],
      }),
    ];
    const result = trends(items, NOW, 3);
    expect(result.labels).toHaveLength(3);
    expect(result.total).toEqual([1, 2, 2]);
    expect(result.added).toEqual([0, 1, 0]);
    expect(result.changed).toEqual([0, 0, 1]);
  });

  it("l'asse ha sempre quattro passi interi", () => {
    expect(axisTop(0)).toBe(4);
    expect(axisTop(5)).toBe(8);
    expect(axisTop(37)).toBe(40);
    expect(axisTop(900)).toBe(2000);
  });
});
