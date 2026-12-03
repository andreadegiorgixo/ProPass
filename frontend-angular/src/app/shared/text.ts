/** Iniziale maiuscola per i monogrammi. Gestisce anche i caratteri fuori dal piano base. */
export function firstLetter(text: string): string {
  const first = Array.from(text.trim())[0];
  return first ? first.toLocaleUpperCase('it') : '?';
}

export type CharKind = 'letter' | 'digit' | 'symbol';

export function charKind(char: string): CharKind {
  return /\p{L}/u.test(char) ? 'letter' : /\p{N}/u.test(char) ? 'digit' : 'symbol';
}
