import { TestBed } from '@angular/core/testing';

import { GoogleSheets, GoogleSheetsError, SCOPE_CREATE, parseSheetLink } from './google-sheets';

const ID = '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms';

describe('parseSheetLink', () => {
  it('legge id e scheda dai link di Fogli Google', () => {
    expect(
      parseSheetLink(`https://docs.google.com/spreadsheets/d/${ID}/edit?gid=42#gid=42`),
    ).toEqual({
      id: ID,
      gid: 42,
    });
    expect(parseSheetLink(`  https://docs.google.com/spreadsheets/u/1/d/${ID}/edit `)).toEqual({
      id: ID,
      gid: null,
    });
    expect(parseSheetLink(`https://docs.google.com/spreadsheets/d/${ID}`)).toEqual({
      id: ID,
      gid: null,
    });
  });

  it('rifiuta altri indirizzi', () => {
    expect(parseSheetLink('https://docs.google.com/document/d/' + ID)).toBeNull();
    expect(parseSheetLink(`https://evil.example/spreadsheets/d/${ID}`)).toBeNull();
    expect(parseSheetLink(ID)).toBeNull();
    expect(parseSheetLink('')).toBeNull();
  });
});

describe('GoogleSheets', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => vi.unstubAllGlobals());

  const service = () => TestBed.inject(GoogleSheets);
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

  it('crea il foglio con celle di solo testo: niente formule', async () => {
    fetchMock.mockResolvedValue(
      json({ spreadsheetUrl: 'https://docs.google.com/spreadsheets/d/x' }),
    );

    const url = await service().createSpreadsheet('token', 'Titolo', [['Nome'], ['=1+1']]);

    expect(url).toBe('https://docs.google.com/spreadsheets/d/x');
    const init = fetchMock.mock.calls[0]![1]!;
    const body = JSON.parse(init.body as string);
    expect(body.sheets[0].data[0].rowData[1].values[0].userEnteredValue).toEqual({
      stringValue: '=1+1',
    });
    expect((init.headers as Record<string, string>)['Authorization']).toBe('Bearer token');
  });

  it('legge la scheda indicata dal link, con gli apici nel nome', async () => {
    fetchMock
      .mockResolvedValueOnce(
        json({
          sheets: [
            { properties: { sheetId: 0, title: 'Uno' } },
            { properties: { sheetId: 7, title: "L'altra" } },
          ],
        }),
      )
      .mockResolvedValueOnce(
        json({
          values: [
            ['Nome', 'Password'],
            ['a', 12],
          ],
        }),
      );

    const rows = await service().readSpreadsheet('token', { id: ID, gid: 7 });

    expect(rows).toEqual([
      ['Nome', 'Password'],
      ['a', '12'],
    ]);
    expect(decodeURIComponent(String(fetchMock.mock.calls[1]![0]))).toContain("/values/'L''altra'");
  });

  it('traduce gli errori di Google in messaggi leggibili', async () => {
    fetchMock.mockResolvedValue(json({ error: {} }, 404));

    await expect(service().readSpreadsheet('token', { id: ID, gid: null })).rejects.toThrowError(
      new GoogleSheetsError('Foglio non trovato: controlla il link.'),
    );
  });

  it('senza lo script di Google non si autorizza', async () => {
    await expect(service().authorize('client', SCOPE_CREATE)).rejects.toBeInstanceOf(
      GoogleSheetsError,
    );
  });
});
