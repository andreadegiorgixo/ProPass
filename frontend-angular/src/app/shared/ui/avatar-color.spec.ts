import {
  AVATAR_COLORS,
  DEFAULT_AVATAR_COLOR,
  contrast,
  letterTone,
  normalizeAvatarColor,
} from './avatar-color';

const TONES = { brand: '#3b1380', light: '#ffffff', dark: '#000000' };

describe('avatar-color', () => {
  it('il predefinito è bianco con la lettera viola', () => {
    expect(DEFAULT_AVATAR_COLOR).toBe('#ffffff');
    expect(letterTone(DEFAULT_AVATAR_COLOR)).toBe('brand');
  });

  it('sceglie bianco sugli sfondi scuri', () => {
    expect(letterTone('#141414')).toBe('light');
    expect(letterTone('#7a4fc7')).toBe('light');
  });

  it('la lettera si legge (almeno 4,5:1) su qualsiasi colore', () => {
    const grays = Array.from(
      { length: 256 },
      (_, i) => `#${i.toString(16).padStart(2, '0').repeat(3)}`,
    );
    for (const color of [
      ...grays,
      ...AVATAR_COLORS.map((c) => c.value),
      '#ff0000',
      '#00ff00',
      '#0000ff',
    ]) {
      expect(contrast(color, TONES[letterTone(color)])).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('un valore mancante o non valido diventa il predefinito', () => {
    expect(normalizeAvatarColor(undefined)).toBe('#ffffff');
    expect(normalizeAvatarColor('red')).toBe('#ffffff');
    expect(normalizeAvatarColor('#ABCDEF')).toBe('#abcdef');
  });
});
