import { splitMatches } from './highlight';

describe('splitMatches', () => {
  it('restituisce un solo pezzo senza termine', () => {
    expect(splitMatches('GitHub', '')).toEqual([{ text: 'GitHub', hit: false }]);
    expect(splitMatches('GitHub', '   ')).toEqual([{ text: 'GitHub', hit: false }]);
  });

  it('evidenzia il termine senza distinguere maiuscole e minuscole', () => {
    expect(splitMatches('GitHub', 'hub')).toEqual([
      { text: 'Git', hit: false },
      { text: 'Hub', hit: true },
    ]);
  });

  it('evidenzia ogni occorrenza', () => {
    expect(splitMatches('banana', 'an')).toEqual([
      { text: 'b', hit: false },
      { text: 'an', hit: true },
      { text: 'an', hit: true },
      { text: 'a', hit: false },
    ]);
  });

  it('non interpreta il termine come espressione regolare', () => {
    expect(splitMatches('a.b (c)', '.b (')).toEqual([
      { text: 'a', hit: false },
      { text: '.b (', hit: true },
      { text: 'c)', hit: false },
    ]);
    expect(splitMatches('abc', '.')).toEqual([{ text: 'abc', hit: false }]);
  });

  it('gestisce il testo vuoto', () => {
    expect(splitMatches('', 'a')).toEqual([{ text: '', hit: false }]);
  });
});
