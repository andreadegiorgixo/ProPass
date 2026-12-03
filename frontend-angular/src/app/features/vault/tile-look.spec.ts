import { tileLook } from './tile-look';

describe('tileLook', () => {
  it('dà sempre la stessa tessera allo stesso nome', () => {
    expect(tileLook('GitHub')).toEqual(tileLook('GitHub'));
  });

  it('ignora maiuscole e spazi ai bordi', () => {
    expect(tileLook('  github ')).toEqual(tileLook('GitHub'));
  });

  it('resta nei valori previsti, anche per nomi insoliti', () => {
    for (const name of ['', 'a', '日本語', '😀 emoji', 'x'.repeat(500)]) {
      const { shape, tone } = tileLook(name);
      expect([0, 1, 2, 3]).toContain(shape);
      expect([0, 1, 2]).toContain(tone);
    }
  });

  it('varia al variare del nome', () => {
    const looks = new Set(
      ['Amazon', 'Netflix', 'GitHub', 'Spotify', 'Poste', 'Banca', 'Gmail', 'Zoom'].map((name) =>
        JSON.stringify(tileLook(name)),
      ),
    );
    expect(looks.size).toBeGreaterThan(3);
  });
});
