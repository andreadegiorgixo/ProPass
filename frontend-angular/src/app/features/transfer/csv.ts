import { UserError } from '../../core/api/api-error';
import { Line, MAX_COLUMNS, tooManyRows } from './table';

// CSV secondo RFC 4180. Il contenuto delle celle non va mai nei messaggi di errore: sono password.

/** Excel in italiano salva i CSV in Windows-1252; browser e altri programmi in UTF-8. */
export function decodeText(bytes: Uint8Array): string {
  if ((bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff)) {
    return new TextDecoder(bytes[0] === 0xff ? 'utf-16le' : 'utf-16be').decode(bytes);
  }
  if (bytes.includes(0)) {
    throw new UserError('Formato non supportato: usa un file .xlsx o .csv.');
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/** Le righe non vuote, ognuna con il numero che ha nel file. */
export function parseCsv(text: string, maxLines: number): Line[] {
  const separator = separatorOf(text);
  const lines: Line[] = [];
  let cells: string[] = [];
  let field = '';
  let quoted = false;
  let atStart = true;
  let line = 1;
  let recordLine = 1;

  const endRecord = () => {
    cells.push(field);
    if (cells.some((cell) => cell.trim() !== '')) {
      if (lines.length >= maxLines) {
        throw tooManyRows();
      }
      lines.push({ number: recordLine, cells: cells.slice(0, MAX_COLUMNS) });
    }
    cells = [];
    field = '';
    atStart = true;
  };

  for (let index = 0; index < text.length; index++) {
    const char = text[index]!;
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"';
        index++;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
        if (char === '\n') {
          line++;
        }
      }
    } else if (char === '"' && atStart) {
      quoted = true;
      atStart = false;
    } else if (char === separator) {
      cells.push(field);
      field = '';
      atStart = true;
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') {
        index++;
      }
      endRecord();
      recordLine = ++line;
    } else {
      field += char;
      atStart = false;
    }
  }
  if (quoted) {
    throw new UserError('CSV non valido: ci sono virgolette aperte e mai chiuse.');
  }
  if (field !== '' || cells.length > 0) {
    endRecord();
  }
  return lines;
}

/** Virgola, punto e virgola o tabulazione: si guarda la riga di intestazione. */
function separatorOf(text: string): string {
  const first = text.split(/\r\n|\r|\n/, 10);
  const header = first.find((row) => row.toLowerCase().includes('password')) ?? first[0] ?? '';
  let chosen = ',';
  let most = 0;
  for (const candidate of [',', ';', '\t']) {
    const count = header.split(candidate).length - 1;
    if (count > most) {
      chosen = candidate;
      most = count;
    }
  }
  return chosen;
}

/** Con il BOM Excel capisce che è UTF-8. I valori restano esattamente quelli salvati. */
export function toCsv(rows: readonly (readonly string[])[]): string {
  const field = (value: string) =>
    /[",;\r\n\t]/.test(value) || value !== value.trim()
      ? `"${value.replaceAll('"', '""')}"`
      : value;
  return '﻿' + rows.map((row) => row.map(field).join(',')).join('\r\n') + '\r\n';
}
