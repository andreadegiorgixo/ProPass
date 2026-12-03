import { EsitoViolazioniInput, PasswordDto } from '../../core/api/models';

const PARALLEL = 5;

/**
 * k-anonymity: dal browser escono solo i primi 5 caratteri esadecimali dell'hash SHA-1.
 * Si usa `fetch` e non HttpClient: a un servizio esterno non devono andare cookie o intestazioni.
 */
export async function pwnedCount(password: string, fetcher: typeof fetch = fetch): Promise<number> {
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(password));
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  const response = await fetcher(`https://api.pwnedpasswords.com/range/${hex.slice(0, 5)}`, {
    headers: { 'Add-Padding': 'true' },
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    throw new Error('Pwned Passwords non disponibile');
  }
  const suffix = hex.slice(5);
  const line = (await response.text()).split('\n').find((row) => row.startsWith(`${suffix}:`));
  return line ? Number(line.split(':')[1]) : 0;
}

/**
 * Controlla ogni password diversa. Restituisce gli esiti delle voci verificate; quelle per cui il
 * servizio non ha risposto tengono il risultato precedente.
 */
export async function checkBreaches(
  items: readonly PasswordDto[],
  lookup: (password: string) => Promise<number> = pwnedCount,
): Promise<{ results: EsitoViolazioniInput[]; failed: number }> {
  const passwords = [...new Set(items.map((item) => item.password))];
  const counts = new Map<string, number>();
  let failed = 0;
  for (let start = 0; start < passwords.length; start += PARALLEL) {
    const batch = passwords.slice(start, start + PARALLEL);
    // Non `batch.map(lookup)`: l'indice finirebbe come secondo argomento.
    const answers = await Promise.allSettled(batch.map((password) => lookup(password)));
    answers.forEach((answer, index) => {
      if (answer.status === 'fulfilled') {
        counts.set(batch[index], answer.value);
      } else {
        failed += 1;
      }
    });
    // Nessuna risposta finora: inutile aspettare tutti gli altri timeout.
    if (counts.size === 0) {
      failed = passwords.length;
      break;
    }
  }
  const results = items.flatMap((item) => {
    const violazioni = counts.get(item.password);
    return violazioni === undefined ? [] : [{ id: item.id, violazioni, versione: item.versione }];
  });
  return { results, failed };
}
