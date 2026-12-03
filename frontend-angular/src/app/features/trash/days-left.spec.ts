import { describe, expect, it } from 'vitest';

import { daysLeft } from './days-left';

describe('daysLeft', () => {
  const deleted = '2026-12-01T10:00:00Z';

  it('conta i giorni che restano nel cestino', () => {
    expect(daysLeft(deleted, Date.parse('2026-12-01T10:00:00Z'))).toBe(30);
    expect(daysLeft(deleted, Date.parse('2026-12-30T11:00:00Z'))).toBe(1);
  });

  it('non va mai sotto zero', () => {
    expect(daysLeft(deleted, Date.parse('2027-03-01T00:00:00Z'))).toBe(0);
  });
});
