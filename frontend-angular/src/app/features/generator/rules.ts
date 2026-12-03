import { DEFAULT_RULES, Rule } from './generator';

export const MAX_PROFILES = 40;
export const MAX_DOMAINS = 200;

export interface DomainRule {
  domain: string;
  profileId: string;
}

export interface Rules {
  profiles: Rule[];
  defaultId: string;
  /** Siti che richiedono un profilo particolare. */
  domains: DomainRule[];
}

export const INITIAL_RULES: Rules = {
  profiles: [...DEFAULT_RULES],
  defaultId: 'standard',
  domains: [],
};

/** "https://www.Banca.example/login" → "banca.example". Stringa vuota se non è un indirizzo. */
export function domainOf(link: string): string {
  const text = link.trim().toLowerCase();
  if (!text || /\s/.test(text)) {
    return '';
  }
  try {
    const host = new URL(/^[a-z][a-z0-9+.-]*:\/\//.test(text) ? text : `https://${text}`).hostname;
    return host.includes('.') ? host.replace(/^www\./, '') : '';
  } catch {
    return '';
  }
}

/** Il profilo per quel sito: il dominio più specifico che combacia, altrimenti il predefinito. */
export function ruleFor(rules: Rules, link = ''): Rule {
  const host = domainOf(link);
  const bound = rules.domains
    .filter(({ domain }) => host === domain || host.endsWith(`.${domain}`))
    .sort((a, b) => b.domain.length - a.domain.length)[0];
  const byId = (id: string) => rules.profiles.find((profile) => profile.id === id);
  return (bound && byId(bound.profileId)) || byId(rules.defaultId) || rules.profiles[0];
}

function isRule(value: unknown): value is Rule {
  const rule = value as Rule;
  const template = DEFAULT_RULES[0] as unknown as Record<string, unknown>;
  return (
    typeof rule === 'object' &&
    rule !== null &&
    Object.entries(template).every(
      ([key, sample]) => typeof (rule as unknown as Record<string, unknown>)[key] === typeof sample,
    ) &&
    ['password', 'passphrase', 'pin'].includes(rule.type) &&
    rule.length >= 4 &&
    rule.length <= 128 &&
    rule.words >= 3 &&
    rule.words <= 12 &&
    ['lower', 'upper', 'digits', 'symbols'].every(
      (set) => typeof rule.min[set as keyof Rule['min']] === 'number',
    )
  );
}

export function readRules(stored: unknown): Rules {
  const source = (typeof stored === 'object' && stored !== null ? stored : {}) as Partial<Rules>;
  const profiles = Array.isArray(source.profiles) ? source.profiles.filter(isRule) : [];
  if (profiles.length === 0) {
    return INITIAL_RULES;
  }
  const known = new Set(profiles.map((profile) => profile.id));
  return {
    profiles: profiles.slice(0, MAX_PROFILES),
    defaultId: known.has(source.defaultId!) ? source.defaultId! : profiles[0].id,
    domains: (Array.isArray(source.domains) ? source.domains : [])
      .filter((entry) => typeof entry?.domain === 'string' && known.has(entry.profileId))
      .slice(0, MAX_DOMAINS),
  };
}
