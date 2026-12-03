/**
 * Aspetto della tessera con l'iniziale di una password: una di quattro forme in uno di tre toni
 * di viola, scelti dal nome. Lo stesso nome ha sempre la stessa tessera, così le righe si
 * riconoscono a colpo d'occhio senza scaricare le icone dei siti.
 */
export interface TileLook {
  shape: 0 | 1 | 2 | 3;
  tone: 0 | 1 | 2;
}

export function tileLook(name: string): TileLook {
  // djb2 sul nome senza maiuscole: stabile e senza dipendenze.
  let hash = 5381;
  for (const char of name.trim().toLowerCase()) {
    hash = (Math.imul(hash, 33) + (char.codePointAt(0) ?? 0)) >>> 0;
  }
  // Rimescolamento finale (come in MurmurHash3): senza, forma e tono dipenderebbero solo
  // dalla somma dei caratteri e nomi simili avrebbero tessere simili.
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b) >>> 0;
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35) >>> 0;
  hash ^= hash >>> 16;
  hash >>>= 0;

  return {
    shape: (hash % 4) as TileLook['shape'],
    tone: (Math.floor(hash / 4) % 3) as TileLook['tone'],
  };
}
