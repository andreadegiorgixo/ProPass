export const ACCENTS = [
  { id: 'violet', label: 'Viola' },
  { id: 'indigo', label: 'Indaco' },
  { id: 'blue', label: 'Blu' },
  { id: 'cyan', label: 'Ciano' },
  { id: 'teal', label: 'Verde acqua' },
  { id: 'pink', label: 'Rosa' },
  { id: 'orange', label: 'Arancio' },
  { id: 'graphite', label: 'Grafite' },
] as const;

export interface Settings {
  theme: 'light' | 'dark' | 'system';
  accent: (typeof ACCENTS)[number]['id'];
  density: 'comfortable' | 'compact';
  textScale: 90 | 100 | 110 | 125;
  radius: 'square' | 'standard' | 'round';
  reduceMotion: boolean;
  passwordFont: 'mono' | 'standard';
  /** Cifre e simboli con un colore diverso nelle password mostrate. */
  colorize: boolean;
  clipboardSeconds: number;
  /** Minuti senza toccare nulla prima che ProPass si blocchi. */
  autoLockMinutes: number;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'light',
  accent: 'violet',
  density: 'comfortable',
  textScale: 100,
  radius: 'standard',
  reduceMotion: false,
  passwordFont: 'mono',
  colorize: true,
  clipboardSeconds: 30,
  autoLockMinutes: 15,
};

const CHOICES: { [K in keyof Settings]?: readonly Settings[K][] } = {
  theme: ['light', 'dark', 'system'],
  accent: ACCENTS.map((accent) => accent.id),
  density: ['comfortable', 'compact'],
  textScale: [90, 100, 110, 125],
  radius: ['square', 'standard', 'round'],
  reduceMotion: [true, false],
  passwordFont: ['mono', 'standard'],
  colorize: [true, false],
};

export const CLIPBOARD_RANGE = { min: 10, max: 300 } as const;
export const LOCK_RANGE = { min: 1, max: 240 } as const;

export const clamp = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.round(value)))
    : fallback;

/** Quello che arriva dal server può essere vecchio o incompleto: ogni voce non valida torna al predefinito. */
export function readSettings(stored: unknown): Settings {
  const source = (typeof stored === 'object' && stored !== null ? stored : {}) as Record<
    string,
    unknown
  >;
  const result: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const [key, allowed] of Object.entries(CHOICES)) {
    if ((allowed as readonly unknown[]).includes(source[key])) {
      result[key] = source[key];
    }
  }
  result['clipboardSeconds'] = clamp(
    source['clipboardSeconds'],
    CLIPBOARD_RANGE.min,
    CLIPBOARD_RANGE.max,
    DEFAULT_SETTINGS.clipboardSeconds,
  );
  result['autoLockMinutes'] = clamp(
    source['autoLockMinutes'],
    LOCK_RANGE.min,
    LOCK_RANGE.max,
    DEFAULT_SETTINGS.autoLockMinutes,
  );
  return result as unknown as Settings;
}
