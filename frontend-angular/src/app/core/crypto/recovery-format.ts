import { Bytes } from './bytes';

// Base32 di Crockford: niente I, L, O, U, che a mano si confondono.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const KEY_BYTES = 32;
const KEY_CHARS = 52;

/** 32 byte come 13 gruppi di 4 caratteri, da copiare anche su carta. */
export function formatRecoveryKey(bytes: Bytes): string {
  let bits = 0;
  let value = 0;
  let text = '';
  for (const byte of bytes) {
    value = ((value << 8) | byte) & 0xfff;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      text += ALPHABET[(value >>> bits) & 31];
    }
  }
  if (bits > 0) {
    text += ALPHABET[(value << (5 - bits)) & 31];
  }
  return text.match(/.{1,4}/g)!.join('-');
}

/** Perdona spazi, trattini, minuscole e le lettere che somigliano a cifre. null = non è una chiave. */
export function parseRecoveryKey(text: string): Bytes | null {
  const clean = text
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
  if (clean.length !== KEY_CHARS) {
    return null;
  }
  const bytes = new Uint8Array(KEY_BYTES);
  let bits = 0;
  let value = 0;
  let index = 0;
  for (const char of clean) {
    const digit = ALPHABET.indexOf(char);
    if (digit < 0) {
      return null;
    }
    value = ((value << 5) | digit) & 0x1fff;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes[index++] = (value >>> bits) & 255;
    }
  }
  return bytes;
}
