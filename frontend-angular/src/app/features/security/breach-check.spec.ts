import { describe, expect, it, vi } from 'vitest';

import { makePassword } from '../../testing/fixtures';
import { checkBreaches, pwnedCount } from './breach-check';

// SHA-1("password") = 5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8
const ANSWER =
  '0018A45C4D1DEF81644B54AB7F969B88D65:1\r\n1E4C9B93F3F0682250B6CF8331B7EE68FD8:42\r\n';

describe('controllo violazioni', () => {
  it("invia solo i primi 5 caratteri dell'hash", async () => {
    const fetcher = vi.fn(async () => new Response(ANSWER));
    expect(await pwnedCount('password', fetcher)).toBe(42);
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.pwnedpasswords.com/range/5BAA6');
    expect(init.credentials).toBe('omit');
  });

  it('chiede una volta sola le password ripetute e riporta la versione', async () => {
    const lookup = vi.fn(async (password: string) => (password === 'a' ? 3 : 0));
    const items = [
      makePassword(1, 'A', { password: 'a', versione: 4 }),
      makePassword(2, 'B', { password: 'a' }),
      makePassword(3, 'C', { password: 'b' }),
    ];
    const { results, failed } = await checkBreaches(items, lookup);
    expect(lookup).toHaveBeenCalledTimes(2);
    expect(lookup.mock.calls[0]).toHaveLength(1);
    expect(results).toEqual([
      { id: 1, violazioni: 3, versione: 4 },
      { id: 2, violazioni: 3, versione: 0 },
      { id: 3, violazioni: 0, versione: 0 },
    ]);
    expect(failed).toBe(0);
  });

  it('se il servizio non risponde non inventa esiti', async () => {
    const items = Array.from({ length: 12 }, (_, i) => makePassword(i, `S${i}`));
    const lookup = vi.fn(async () => Promise.reject(new Error('giù')));
    const outcome = await checkBreaches(items, lookup);
    expect(outcome).toEqual({ results: [], failed: 12 });
    expect(lookup).toHaveBeenCalledTimes(5);
  });
});
