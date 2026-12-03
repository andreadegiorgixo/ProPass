import { makePassword } from '../../testing/fixtures';
import { decodeText, parseCsv, toCsv } from './csv';
import { planImport, previewRows } from './import-engine';
import { HEADERS, exportTable } from './spreadsheet';
import { ImportRow, Line, findTable, ignoredColumns, rowsFrom } from './table';

const utf8 = (text: string) => new TextEncoder().encode(text);

function read(csv: string) {
  const table = findTable([parseCsv(csv, 100)]);
  return { table, rows: rowsFrom(table, table.mapping) };
}

const lines = (...rows: string[][]): Line[] =>
  rows.map((cells, index) => ({ number: index + 1, cells }));

describe('CSV', () => {
  it('punto e virgola, BOM, virgolette e campi su più righe', () => {
    const csv = decodeText(
      utf8(
        '﻿Nome;Link;Username;Password;Note\r\nSito;a.it;anna;"a;b""c";"riga 1\nriga 2"\r\nX;x.it;u;p;\r\n',
      ),
    );
    const { rows } = read(csv);

    expect(rows[0]).toMatchObject({ riga: 2, password: 'a;b"c', note: 'riga 1\nriga 2' });
    // La riga dopo un campo su più righe conserva il suo numero nel file.
    expect(rows[1]).toMatchObject({ riga: 4, nomePassword: 'X', note: null });
  });

  it('Windows-1252 si legge come lo scrive Excel', () => {
    const bytes = new Uint8Array([...utf8('Nome,Password\nCitt'), 0xe0, ...utf8(',p\n')]);

    expect(read(decodeText(bytes)).rows[0]!.nomePassword).toBe('Città');
  });

  it('rifiuta file binari e virgolette lasciate aperte', () => {
    expect(() => decodeText(new Uint8Array([1, 0, 2]))).toThrow('Formato non supportato');
    expect(() => parseCsv('Nome,Password\n"a,b\n', 10)).toThrow('virgolette aperte');
    expect(() => parseCsv('a\nb\nc\n', 2)).toThrow('Troppe righe');
  });

  it('scrivere e rileggere non cambia i valori', () => {
    const rows = [HEADERS, ['a,b', 'x', ' spazi ', '=SOMMA(A1)', 'uno\r\ndue', '2026-12-03']];

    expect(parseCsv(decodeText(utf8(toCsv(rows))), 10).map((line) => line.cells)).toEqual(rows);
  });
});

describe('riconoscimento delle colonne', () => {
  it('Firefox: il nome viene dal dominio, le colonne in più sono segnalate', () => {
    const { table, rows } = read(
      '"url","username","password","httpRealm"\n"https://utente@www.GitHub.com:443/login?x=1","anna","p w ",""\n',
    );

    expect(rows[0]).toMatchObject({ nomePassword: 'github.com', password: 'p w ' });
    expect(ignoredColumns(table, table.mapping)).toEqual(['httpRealm']);
    expect(table.preset).toBeNull();
  });

  it('Bitwarden: cartella, preferite e note', () => {
    const { table, rows } = read(
      'folder,favorite,type,name,notes,login_uri,login_username,login_password\nLavoro,1,login,Posta,ciao,mail.example,anna,segreta\n',
    );

    expect(table.preset).toBe('Bitwarden');
    expect(rows[0]).toMatchObject({
      nomePassword: 'Posta',
      note: 'ciao',
      link: 'mail.example',
      extra: { cartella: 'Lavoro', preferita: true },
    });
    expect(ignoredColumns(table, table.mapping)).toEqual(['type']);
  });

  it('Chrome', () => {
    expect(read('name,url,username,password,note\na,b,c,d,\n').table.preset).toBe('Chrome');
  });

  it('l’intestazione può stare più in basso e in un altro foglio', () => {
    const table = findTable([
      lines(['solo un titolo']),
      lines(['Le mie password'], ['Nome utente', 'PASSWORD', 'Sito web'], ['anna', '42', 'a.it']),
    ]);

    expect(rowsFrom(table, table.mapping)[0]).toMatchObject({
      riga: 3,
      username: 'anna',
      password: '42',
      link: 'a.it',
    });
  });

  it('colonne sconosciute: si propone l’abbinamento a mano', () => {
    const table = findTable([lines(['Sito', 'Chiave segreta'], ['a.it', 'xyz'])]);

    expect(table.recognized).toBe(false);
    const rows = rowsFrom(table, { ...table.mapping, password: 1 });
    expect(rows[0]).toMatchObject({ link: 'a.it', password: 'xyz' });
  });

  it('senza intestazione o senza dati si spiega perché', () => {
    expect(() => findTable([lines(['a'])])).toThrow('Non trovo l’intestazione');
    expect(() => findTable([lines(['Nome', 'Password'])])).toThrow('non ci sono righe');
  });
});

describe('duplicati', () => {
  const saved = makePassword(1, 'GitHub', {
    link: 'https://www.github.com/',
    username: 'Anna',
    password: 'vecchia',
    note: 'a\nb',
  });
  const row = (password: string, extra: Partial<ImportRow> = {}): ImportRow => ({
    riga: 2,
    nomePassword: 'github',
    link: 'github.com',
    username: 'anna',
    password,
    note: 'a\r\nb',
    ...extra,
  });
  const totals = (strategy: 'SALTA' | 'AGGIORNA' | 'AGGIUNGI') => {
    const { aggiunte, aggiornate, saltate } = planImport([row('nuova')], strategy, [saved]);
    return [aggiunte, aggiornate, saltate];
  };

  it('riconosce identiche, diverse, nuove ed errate', () => {
    const preview = previewRows(
      [row('vecchia'), row('nuova'), row('x', { link: 'altro.it' }), row('', { link: '' })],
      [saved],
    );

    expect(preview.map((item) => item.stato)).toEqual(['IDENTICA', 'DIVERSA', 'NUOVA', 'ERRORE']);
    expect(preview[3]!.errore).toBe('Manca il link. Manca la password');
  });

  it('applica la scelta', () => {
    expect(totals('SALTA')).toEqual([0, 0, 1]);
    expect(totals('AGGIORNA')).toEqual([0, 1, 0]);
    expect(totals('AGGIUNGI')).toEqual([1, 0, 0]);
    expect(planImport([row('nuova')], 'AGGIORNA', [saved]).plan.aggiornate[0]).toMatchObject({
      id: 1,
      input: { password: 'nuova', nomePassword: 'GitHub', versione: 0 },
    });
  });

  it('righe ripetute nello stesso file non si duplicano', () => {
    const same = row('p', { link: 'nuovo.it' });
    const planned = planImport([same, { ...same, riga: 3 }], 'AGGIORNA', []);

    expect([planned.aggiunte, planned.aggiornate, planned.saltate]).toEqual([1, 0, 1]);
  });

  it('una riga più sotto che cambia una voce nuova ne conserva la precedente', () => {
    const first = row('uno', { link: 'nuovo.it' });
    const { plan } = planImport([first, { ...first, password: 'due' }], 'AGGIORNA', []);

    expect(plan.nuove).toHaveLength(1);
    expect(plan.nuove[0]).toMatchObject({ password: 'due', storico: [{ password: 'uno' }] });
  });

  it('esportare e reimportare il proprio vault non aggiunge nulla', () => {
    const items = [
      makePassword(1, 'Formula', { password: '=SOMMA(A1:A2)', note: 'uno\ndue' }),
      makePassword(2, 'Cifre', { password: '000123456789012345' }),
    ];
    const { rows } = read(toCsv(exportTable(items)));

    expect(previewRows(rows, items).map((item) => item.stato)).toEqual(['IDENTICA', 'IDENTICA']);
    expect(previewRows(rows, []).map((item) => item.stato)).toEqual(['NUOVA', 'NUOVA']);
  });
});
