/**
 * Colori dell'avatar. Non sono token di tema: sono dati scelti dall'utente e salvati sul server
 * ("#rrggbb"), per questo stanno qui e non in tokens.css.
 */
export const DEFAULT_AVATAR_COLOR = '#ffffff';

export interface AvatarColor {
  value: string;
  name: string;
}

export const AVATAR_COLORS: readonly AvatarColor[] = [
  { value: DEFAULT_AVATAR_COLOR, name: 'Bianco' },
  { value: '#e6dcf8', name: 'Lilla' },
  { value: '#7a4fc7', name: 'Viola' },
  { value: '#e4f45e', name: 'Limone' },
  { value: '#b8f2d4', name: 'Menta' },
  { value: '#bfe3ff', name: 'Cielo' },
  { value: '#ffd1e8', name: 'Rosa' },
  { value: '#ff8a73', name: 'Corallo' },
  { value: '#141414', name: 'Nero' },
];

/** Colore della lettera: il viola di marca quando si legge bene, altrimenti bianco o nero. */
export type LetterTone = 'brand' | 'light' | 'dark';

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
/** Uguale a --color-primary: serve qui per calcolare il contrasto. */
const BRAND_VIOLET = '#3b1380';
/** WCAG AA per il testo normale (l'iniziale in barra è piccola). */
const MIN_CONTRAST = 4.5;

export function normalizeAvatarColor(color: string | null | undefined): string {
  return color && HEX_COLOR.test(color) ? color.toLowerCase() : DEFAULT_AVATAR_COLOR;
}

export function letterTone(background: string): LetterTone {
  const color = normalizeAvatarColor(background);
  if (contrast(color, BRAND_VIOLET) >= MIN_CONTRAST) {
    return 'brand';
  }
  // Su qualsiasi colore almeno uno tra bianco e nero supera 4,5:1.
  return contrast(color, '#ffffff') >= MIN_CONTRAST ? 'light' : 'dark';
}

export function contrast(first: string, second: string): number {
  const [low, high] = [luminance(first), luminance(second)].sort((a, b) => a - b);
  return (high! + 0.05) / (low! + 0.05);
}

function luminance(color: string): number {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const channel = parseInt(color.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
}
