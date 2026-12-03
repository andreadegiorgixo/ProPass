import { TestBed } from '@angular/core/testing';

import { fastDerivation } from '../../testing/crypto';
import { makePassword } from '../../testing/fixtures';
import { Backup } from './backup';
import { exportTable, readWorkbook, writeWorkbook } from './spreadsheet';
import { findTable, rowsFrom } from './table';

describe('file Excel', () => {
  it('scrive e rilegge: formule e zeri iniziali restano testo', async () => {
    const items = [
      makePassword(1, 'Formula', { password: '=SOMMA(A1:A2)', note: 'uno\ndue' }),
      makePassword(2, 'Cifre', { password: '000123456789012345', username: ' anna ' }),
    ];

    const table = findTable(await readWorkbook(await writeWorkbook(exportTable(items).slice(1))));

    expect(rowsFrom(table, table.mapping)).toMatchObject([
      { riga: 2, password: '=SOMMA(A1:A2)', note: 'uno\ndue' },
      { riga: 3, password: '000123456789012345', username: 'anna' },
    ]);
  });

  it('il modello ha l’intestazione e nessuna riga', async () => {
    const sheets = await readWorkbook(await writeWorkbook([], { instructions: true }));

    expect(sheets).toHaveLength(2);
    expect(() => findTable(sheets)).toThrow('non ci sono righe');
  });

  it('un file che non è un foglio viene spiegato', async () => {
    await expect(readWorkbook(new Blob(['ciao']))).rejects.toThrow('non è un foglio Excel');
  });
});

describe('backup cifrato', () => {
  let backup: Backup;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [fastDerivation] });
    backup = TestBed.inject(Backup);
  });

  const item = makePassword(1, 'GitHub', {
    password: 'parola-riservata',
    preferita: true,
    cartella: 'Lavoro',
    etichette: ['casa'],
    storico: [{ password: 'prima', sostituitaIl: '2026-01-01T00:00:00Z' }],
  });

  it('non contiene nulla in chiaro e si riapre con tutti i campi', async () => {
    const text = JSON.stringify(await backup.create([item], 'password del backup'));
    expect(text).not.toContain('GitHub');
    expect(text).not.toContain('riservata');

    const rows = await backup.open(backup.parse(text), 'password del backup');

    expect(rows).toMatchObject([
      {
        riga: 1,
        nomePassword: 'GitHub',
        password: 'parola-riservata',
        extra: { preferita: true, cartella: 'Lavoro', etichette: ['casa'], storico: item.storico },
      },
    ]);
  });

  it('password sbagliata o file di altro tipo', async () => {
    const file = await backup.create([item], 'password del backup');

    await expect(backup.open(file, 'sbagliata')).rejects.toThrow('Password del backup errata');
    expect(() => backup.parse('{"a":1}')).toThrow('non è un backup');
    expect(() => backup.parse('ciao')).toThrow('non è un backup');
    expect(() =>
      backup.parse(JSON.stringify({ ...file, kdf: { ...file.kdf, memoria: 8 } })),
    ).toThrow('non è un backup');
  });
});
