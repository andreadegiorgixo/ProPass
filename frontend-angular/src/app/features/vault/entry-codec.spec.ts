import { makePassword } from '../../testing/fixtures';
import { HISTORY_SIZE, buildContent, entryProblems, readContent } from './entry-codec';
import { searchEntries } from './search';

const OLD = makePassword(1, 'GitHub', {
  password: 'vecchia',
  passwordCambiataIl: '2025-01-01',
  preferita: true,
  cartella: 'Lavoro',
});

const input = (password: string) => ({
  nomePassword: 'GitHub',
  password,
  link: 'github.com',
  username: 'mario',
  note: null,
});

describe('contenuto di una voce', () => {
  it('se la password cambia, quella di prima entra nella cronologia', () => {
    const content = buildContent(input('nuova'), OLD, {}, new Date('2026-12-03T10:00:00Z'));

    expect(content.storico).toEqual([
      { password: 'vecchia', sostituitaIl: '2026-12-03T10:00:00.000Z' },
    ]);
    expect(content.passwordCambiataIl).toBe('2026-12-03');
    expect(content.passwordId).not.toBe(OLD.passwordId);
    // I campi non indicati restano com'erano.
    expect(content.preferita).toBe(true);
    expect(content.cartella).toBe('Lavoro');
  });

  it('se non cambia restano data, identificativo e cronologia', () => {
    const content = buildContent(input('vecchia'), OLD);

    expect(content.passwordCambiataIl).toBe('2025-01-01');
    expect(content.passwordId).toBe(OLD.passwordId);
    expect(content.storico).toEqual([]);
  });

  it('la cronologia ha un limite', () => {
    const storico = Array.from({ length: HISTORY_SIZE }, (_, index) => ({
      password: `p${index}`,
      sostituitaIl: '2026-01-01T00:00:00Z',
    }));

    expect(buildContent(input('nuova'), { ...OLD, storico }).storico).toHaveLength(HISTORY_SIZE);
  });

  it('un contenuto incompleto prende i valori predefiniti', () => {
    const content = readContent({ nomePassword: 'x', password: 'y' }, '2026-02-03');

    expect(content).toMatchObject({
      link: '',
      note: null,
      preferita: false,
      etichette: [],
      storico: [],
      passwordCambiataIl: '2026-02-03',
    });
    expect(content.passwordId).not.toBe('');
  });

  it('segnala ciò che manca o è troppo lungo', () => {
    expect(entryProblems(input('x'))).toEqual([]);
    expect(entryProblems({ ...input('x'.repeat(1001)), link: '' })).toEqual([
      'Manca il link',
      'Password troppo lunga (massimo 1000 caratteri)',
    ]);
  });

  it('la ricerca ignora accenti e maiuscole e rispetta il filtro', () => {
    const items = [makePassword(1, 'Città'), makePassword(2, 'Banca', { username: 'citta' })];

    expect(searchEntries(items, 'CITTA', 'nome').map((item) => item.id)).toEqual([1]);
    expect(searchEntries(items, 'città', 'tutto').map((item) => item.id)).toEqual([1, 2]);
    expect(searchEntries(items, 'secret-1', 'tutto')).toEqual([]);
  });
});
