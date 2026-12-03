import { UserError } from '../../core/api/api-error';
import { PasswordDto } from '../../core/api/models';
import { HEADER_SEARCH, Line, MAX_COLUMNS, MAX_ROWS, tooManyRows } from './table';

export const HEADERS = ['Nome', 'Link', 'Username', 'Password', 'Note', 'Creata il'];
const WIDTHS = [28, 40, 32, 28, 48, 14];
const HEADER_VIOLET = '#3B1380';

const INSTRUCTIONS = [
  'Come compilare il modello di ProPass',
  '1. Scrivi una password per riga nel foglio "Password", sotto l\'intestazione.',
  '2. Nome, Link, Username e Password sono obbligatori. Le Note sono facoltative.',
  '3. La colonna "Creata il" si può lasciare vuota: la data la mette ProPass.',
  '4. Per password o username fatti di sole cifre, imposta prima la cella come Testo.',
  '5. Salva il file e caricalo in ProPass, nella pagina "Importa ed esporta".',
  'Con Google Fogli: carica questo file su Google Drive, compilalo e scaricalo con File > Scarica.',
  "Attenzione: il file contiene password in chiaro. Eliminalo dopo l'importazione.",
];

/** Il vault come tabella di testo, intestazione compresa. */
export function exportTable(items: readonly PasswordDto[]): string[][] {
  return [
    HEADERS,
    ...items.map((item) => [
      item.nomePassword,
      item.link,
      item.username,
      item.password,
      item.note ?? '',
      item.creazionePassword,
    ]),
  ];
}

/** Le righe non vuote di ogni foglio di un .xlsx. La libreria si carica solo quando serve. */
export async function readWorkbook(file: Blob): Promise<Line[][]> {
  const { default: readXlsxFile } = await import('read-excel-file/browser');
  let sheets;
  try {
    // I numeri restano il testo scritto nel file, e gli spazi non si tolgono: possono essere password.
    sheets = await readXlsxFile<string>(file, { trim: false, parseNumber: (text) => text });
  } catch {
    throw new UserError(
      'Il file non è un foglio Excel leggibile. Se è protetto da password, togli la protezione.',
    );
  }
  return sheets.map(({ data }) => {
    const lines: Line[] = [];
    data.forEach((row, index) => {
      const cells = row.slice(0, MAX_COLUMNS).map(cellText);
      if (cells.some((cell) => cell.trim() !== '')) {
        if (lines.length >= MAX_ROWS + HEADER_SEARCH) {
          throw tooManyRows();
        }
        lines.push({ number: index + 1, cells });
      }
    });
    return lines;
  });
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  const text = String(value);
  // Excel scrive i numeri molto lunghi in notazione scientifica: si riportano per esteso.
  return /^-?\d+(\.\d+)?E[+-]?\d+$/i.test(text)
    ? Number(text).toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 20 })
    : text;
}

/**
 * Un .xlsx con le password, o il modello vuoto con le istruzioni. Tutte le celle sono di testo: un
 * valore che inizia con "=" non diventa una formula e gli zeri iniziali restano.
 */
export async function writeWorkbook(
  rows: readonly (readonly string[])[],
  options: { instructions?: boolean } = {},
): Promise<Blob> {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const header = HEADERS.map((value) => ({
    value,
    type: String,
    fontWeight: 'bold' as const,
    textColor: '#FFFFFF',
    backgroundColor: HEADER_VIOLET,
  }));
  const body = rows.map((row) => row.map((value) => ({ value, type: String, format: '@' })));
  const password = {
    sheet: 'Password',
    data: [header, ...body],
    columns: WIDTHS.map((width) => ({ width })),
    stickyRowsCount: 1,
  };
  const guide = {
    sheet: 'Istruzioni',
    data: INSTRUCTIONS.map((value) => [{ value, type: String }]),
    columns: [{ width: 100 }],
  };
  return writeXlsxFile(options.instructions ? [password, guide] : [password]).toBlob();
}
