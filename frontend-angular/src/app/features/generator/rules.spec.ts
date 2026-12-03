import { describe, expect, it } from 'vitest';

import { DEFAULT_RULES } from './generator';
import { INITIAL_RULES, Rules, domainOf, readRules, ruleFor } from './rules';

const RULES: Rules = {
  ...INITIAL_RULES,
  domains: [
    { domain: 'example.com', profileId: 'compatible' },
    { domain: 'pin.example.com', profileId: 'pin' },
  ],
};

describe('regole di generazione', () => {
  it('ricava il dominio da un link', () => {
    expect(domainOf('https://www.Banca.example/login?x=1')).toBe('banca.example');
    expect(domainOf('posta.example')).toBe('posta.example');
    expect(domainOf('non un link')).toBe('');
    expect(domainOf('')).toBe('');
  });

  it('sceglie il dominio più specifico, anche per i sottodomini', () => {
    expect(ruleFor(RULES, 'https://accedi.example.com').id).toBe('compatible');
    expect(ruleFor(RULES, 'pin.example.com').id).toBe('pin');
    expect(ruleFor(RULES, 'falsoexample.com').id).toBe('standard');
    expect(ruleFor(RULES).id).toBe('standard');
  });

  it('scarta ciò che non è valido e ripiega sui profili di partenza', () => {
    expect(readRules(null)).toEqual(INITIAL_RULES);
    expect(readRules({ profiles: [{ id: 'x' }] })).toEqual(INITIAL_RULES);
    const read = readRules({
      profiles: [DEFAULT_RULES[1]],
      defaultId: 'sparito',
      domains: [{ domain: 'a.example', profileId: 'sparito' }],
    });
    expect(read).toEqual({ profiles: [DEFAULT_RULES[1]], defaultId: 'compatible', domains: [] });
  });
});
