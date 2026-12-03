import { describe, expect, it } from 'vitest';

import { EFF_WORDS } from './eff-words';
import {
  DEFAULT_RULES,
  FAST_GUESSES,
  Rule,
  SLOW_GUESSES,
  WORD_COUNT,
  crackTime,
  entropyBits,
  generate,
  randomInt,
  ruleProblem,
  scoreFromEntropy,
} from './generator';

const [standard, , passphrase, pin] = DEFAULT_RULES;

describe('generatore', () => {
  it('rispetta lunghezza e minimi di ogni insieme', () => {
    const rule: Rule = {
      ...standard,
      length: 8,
      min: { lower: 2, upper: 2, digits: 2, symbols: 2 },
    };
    for (let i = 0; i < 50; i += 1) {
      const value = generate(rule);
      expect(value).toHaveLength(8);
      expect(value.match(/[a-z]/g)).toHaveLength(2);
      expect(value.match(/[A-Z]/g)).toHaveLength(2);
      expect(value.match(/\d/g)).toHaveLength(2);
    }
  });

  it('esclude i caratteri ambigui e quelli indicati', () => {
    const rule: Rule = { ...standard, length: 128, excludeAmbiguous: true, exclude: 'abc' };
    expect(generate(rule)).not.toMatch(/[Il1O0o|abc]/);
  });

  it('un PIN è fatto di sole cifre', () => {
    expect(generate(pin)).toMatch(/^\d{6}$/);
  });

  it('compone una passphrase dalla lista di 7776 parole', () => {
    expect(EFF_WORDS).toHaveLength(WORD_COUNT);
    const words = generate({ ...passphrase, separator: ' ', capitalize: true }, EFF_WORDS).split(
      ' ',
    );
    expect(words).toHaveLength(5);
    expect(words.every((word) => /^[A-Z]/.test(word))).toBe(true);
  });

  it('spiega perché una regola è impossibile', () => {
    expect(ruleProblem({ ...standard, length: 4, min: { ...standard.min, digits: 9 } })).toContain(
      'superano',
    );
    const empty: Rule = { ...standard, lower: false, upper: false, digits: false, symbols: false };
    expect(ruleProblem(empty)).toContain('Nessun carattere');
    expect(() => generate(empty)).toThrow();
  });

  it("estrae numeri nell'intervallo e rifiuta intervalli non validi", () => {
    const seen = new Set(Array.from({ length: 500 }, () => randomInt(5)));
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 4]);
    expect(() => randomInt(0)).toThrow(RangeError);
  });

  it('stima robustezza e tempi', () => {
    expect(scoreFromEntropy(entropyBits(pin))).toBe(0);
    expect(scoreFromEntropy(entropyBits(standard))).toBe(4);
    expect(crackTime(10, FAST_GUESSES)).toBe('meno di un secondo');
    expect(crackTime(entropyBits(standard), SLOW_GUESSES)).toBe('oltre un miliardo di anni');
  });
});
