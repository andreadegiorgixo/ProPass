/** Generatore di password, passphrase e PIN. Tutto avviene nel browser: nulla viene inviato. */

export type RuleType = 'password' | 'passphrase' | 'pin';
export type CharSet = 'lower' | 'upper' | 'digits' | 'symbols';
export type Score = 0 | 1 | 2 | 3 | 4;

export interface Rule {
  id: string;
  name: string;
  type: RuleType;
  length: number;
  lower: boolean;
  upper: boolean;
  digits: boolean;
  symbols: boolean;
  /** Quanti caratteri di ciascun insieme devono comparire almeno. */
  min: Record<CharSet, number>;
  symbolSet: string;
  excludeAmbiguous: boolean;
  exclude: string;
  words: number;
  separator: string;
  capitalize: boolean;
  includeNumber: boolean;
}

export const ALL_SYMBOLS = '!@#$%^&*()-_=+[]{};:,.?';

const base: Rule = {
  id: 'standard',
  name: 'Standard',
  type: 'password',
  length: 20,
  lower: true,
  upper: true,
  digits: true,
  symbols: true,
  min: { lower: 1, upper: 1, digits: 1, symbols: 1 },
  symbolSet: ALL_SYMBOLS,
  excludeAmbiguous: false,
  exclude: '',
  words: 5,
  separator: '-',
  capitalize: false,
  includeNumber: false,
};

export const DEFAULT_RULES: readonly Rule[] = [
  base,
  { ...base, id: 'compatible', name: 'Compatibile', length: 16, symbolSet: '!@#-_.' },
  { ...base, id: 'passphrase', name: 'Passphrase', type: 'passphrase' },
  { ...base, id: 'pin', name: 'PIN', type: 'pin', length: 6 },
];

const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const UPPER = LOWER.toUpperCase();
const DIGITS = '0123456789';
const AMBIGUOUS = 'Il1O0o|';
/** Dimensione della lista diceware: serve per l'entropia anche prima di averla caricata. */
export const WORD_COUNT = 7776;

/** Intero uniforme in [0, max): i valori della coda sbilanciata vengono estratti di nuovo. */
export function randomInt(max: number): number {
  if (!Number.isInteger(max) || max < 1 || max > 2 ** 32) {
    throw new RangeError('Intervallo non valido');
  }
  const limit = Math.floor(2 ** 32 / max) * max;
  const buffer = new Uint32Array(1);
  do {
    crypto.getRandomValues(buffer);
  } while (buffer[0] >= limit);
  return buffer[0] % max;
}

const pick = <T>(list: readonly T[]): T => list[randomInt(list.length)];

export function characterPools(rule: Rule): { chars: string[]; min: number }[] {
  const banned = new Set([...rule.exclude, ...(rule.excludeAmbiguous ? AMBIGUOUS : '')]);
  const clean = (source: string) =>
    [...new Set(source)].filter((char) => !banned.has(char) && !/\s/.test(char));

  if (rule.type === 'pin') {
    return [{ chars: clean(DIGITS), min: 0 }];
  }
  const sets: [CharSet, string][] = [
    ['lower', LOWER],
    ['upper', UPPER],
    ['digits', DIGITS],
    // Lettere e cifre scritte tra i simboli non contano: altrimenti falserebbero i minimi.
    ['symbols', rule.symbolSet.replace(/[\p{L}\p{N}]/gu, '')],
  ];
  return sets
    .filter(([name]) => rule[name])
    .map(([name, source]) => ({ chars: clean(source), min: rule.min[name] }));
}

/** Perché la regola non può produrre nulla; stringa vuota se è tutto a posto. */
export function ruleProblem(rule: Rule): string {
  if (rule.type === 'passphrase') {
    return '';
  }
  const pools = characterPools(rule);
  if (pools.every((pool) => pool.chars.length === 0)) {
    return 'Nessun carattere disponibile: attiva almeno un insieme.';
  }
  if (pools.some((pool) => pool.min > 0 && pool.chars.length === 0)) {
    return 'Un insieme richiesto è rimasto senza caratteri.';
  }
  if (pools.reduce((sum, pool) => sum + pool.min, 0) > rule.length) {
    return 'I minimi richiesti superano la lunghezza.';
  }
  return '';
}

export function generate(rule: Rule, wordList: readonly string[] = []): string {
  const problem = ruleProblem(rule);
  if (problem) {
    throw new Error(problem);
  }

  if (rule.type === 'passphrase') {
    if (wordList.length === 0) {
      throw new Error('Lista di parole non ancora caricata.');
    }
    const words = Array.from({ length: rule.words }, () => {
      const word = pick(wordList);
      return rule.capitalize ? word[0].toUpperCase() + word.slice(1) : word;
    });
    if (rule.includeNumber) {
      words[randomInt(words.length)] += pick([...DIGITS]);
    }
    return words.join(rule.separator);
  }

  const pools = characterPools(rule).filter((pool) => pool.chars.length > 0);
  const union = pools.flatMap((pool) => pool.chars);
  const draw = (length: number, from: string[]) => Array.from({ length }, () => pick(from));
  const satisfies = (chars: string[]) =>
    pools.every((pool) => chars.filter((char) => pool.chars.includes(char)).length >= pool.min);

  // Ridisegnando da capo il risultato resta uniforme tra tutte le stringhe che rispettano i minimi.
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const candidate = draw(rule.length, union);
    if (satisfies(candidate)) {
      return candidate.join('');
    }
  }
  // Minimi molto stretti: prima i caratteri obbligatori, poi si mescola (Fisher–Yates).
  const chars = pools.flatMap((pool) => draw(pool.min, pool.chars));
  chars.push(...draw(rule.length - chars.length, union));
  for (let index = chars.length - 1; index > 0; index -= 1) {
    const other = randomInt(index + 1);
    [chars[index], chars[other]] = [chars[other], chars[index]];
  }
  return chars.join('');
}

export function entropyBits(rule: Rule): number {
  if (ruleProblem(rule)) {
    return 0;
  }
  if (rule.type === 'passphrase') {
    const number = rule.includeNumber ? Math.log2(10 * rule.words) : 0;
    return rule.words * Math.log2(WORD_COUNT) + number;
  }
  const available = characterPools(rule).reduce((sum, pool) => sum + pool.chars.length, 0);
  return rule.length * Math.log2(available);
}

export function scoreFromEntropy(bits: number): Score {
  return bits < 28 ? 0 : bits < 36 ? 1 : bits < 60 ? 2 : bits < 80 ? 3 : 4;
}

export const SCORE_LABELS: Record<Score, string> = {
  0: 'Molto debole',
  1: 'Debole',
  2: 'Discreta',
  3: 'Robusta',
  4: 'Ottima',
};

/** Tentativi al secondo: attacco al sito (lento) o a un database rubato (veloce). */
export const SLOW_GUESSES = 1e4;
export const FAST_GUESSES = 1e11;

/** Tempo medio per trovare un segreto con quell'entropia. */
export function crackTime(bits: number, guessesPerSecond: number): string {
  const seconds = 2 ** Math.max(bits - 1, 0) / guessesPerSecond;
  if (seconds < 1) {
    return 'meno di un secondo';
  }
  const units: [string, string, number][] = [
    ['secondo', 'secondi', 60],
    ['minuto', 'minuti', 60],
    ['ora', 'ore', 24],
    ['giorno', 'giorni', 365],
    ['anno', 'anni', 1000],
  ];
  let value = seconds;
  for (const [one, many, size] of units) {
    if (value < size) {
      const whole = Math.floor(value);
      return `${whole} ${whole === 1 ? one : many}`;
    }
    value /= size;
  }
  return value < 1e6
    ? `${Math.floor(value).toLocaleString('it-IT')} millenni`
    : 'oltre un miliardo di anni';
}
