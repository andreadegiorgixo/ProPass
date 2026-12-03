import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

import { UserError } from '../../core/api/api-error';

/*
 * Collegamento diretto a Google Fogli, tutto nel browser: il token di Google non passa dal backend e
 * non viene salvato. Lo script di Google si carica solo quando l'utente chiede di collegarsi.
 * Le chiamate usano fetch, non HttpClient: un 401 di Google non è una sessione ProPass scaduta.
 */

const GOOGLE_SCRIPT = 'https://accounts.google.com/gsi/client';
const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';

/** Permesso minimo per creare un foglio: dà accesso solo ai file creati da ProPass. */
export const SCOPE_CREATE = 'https://www.googleapis.com/auth/drive.file';
/** Per leggere un foglio già esistente, indicato con il suo link. Sola lettura. */
export const SCOPE_READ = 'https://www.googleapis.com/auth/spreadsheets.readonly';

/** Errore con un messaggio già pronto da mostrare. */
export class GoogleSheetsError extends UserError {}

export interface SheetLink {
  id: string;
  /** La scheda indicata nel link; null = la prima. */
  gid: number | null;
}

export function parseSheetLink(text: string): SheetLink | null {
  const match =
    /^https:\/\/docs\.google\.com\/spreadsheets\/(?:u\/\d+\/)?d\/([\w-]{20,})(?=$|[/?#])/.exec(
      text.trim(),
    );
  if (!match) {
    return null;
  }
  const gid = /[#?&]gid=(\d+)/.exec(text);
  return { id: match[1]!, gid: gid ? Number(gid[1]) : null };
}

interface TokenResponse {
  access_token?: string;
  scope?: string;
  error?: string;
}

interface GoogleIdentity {
  accounts: {
    oauth2: {
      initTokenClient(config: {
        client_id: string;
        scope: string;
        callback: (response: TokenResponse) => void;
        error_callback: (error: { type?: string }) => void;
      }): { requestAccessToken(): void };
    };
  };
}

interface SheetProperties {
  sheetId: number;
  title: string;
}

@Injectable({ providedIn: 'root' })
export class GoogleSheets {
  private readonly document = inject(DOCUMENT);
  private loading: Promise<void> | null = null;

  /** Lo script di Google è pronto: si può chiedere l'autorizzazione. */
  readonly ready = signal(false);

  load(): Promise<void> {
    if (this.identity()) {
      this.ready.set(true);
      return Promise.resolve();
    }
    this.loading ??= new Promise<void>((resolve, reject) => {
      const script = this.document.createElement('script');
      script.src = GOOGLE_SCRIPT;
      script.async = true;
      script.onload = () => {
        this.ready.set(true);
        resolve();
      };
      script.onerror = () => {
        script.remove();
        this.loading = null;
        reject(
          new GoogleSheetsError('Non riusciamo a contattare Google. Controlla la connessione.'),
        );
      };
      this.document.head.append(script);
    });
    return this.loading;
  }

  /**
   * Apre la finestra di Google e restituisce un token a breve durata.
   * Va chiamato direttamente da un click, altrimenti il browser blocca la finestra.
   */
  authorize(clientId: string, scope: string): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      const identity = this.identity();
      if (!identity) {
        reject(new GoogleSheetsError('Google non è ancora pronto. Riprova.'));
        return;
      }
      identity.accounts.oauth2
        .initTokenClient({
          client_id: clientId,
          scope,
          callback: (response) => {
            if (!response.access_token || response.error) {
              reject(new GoogleSheetsError("Google non ha concesso l'accesso."));
            } else if (response.scope && !response.scope.split(' ').includes(scope)) {
              reject(new GoogleSheetsError('Serve il permesso sui Fogli: riprova e spuntalo.'));
            } else {
              resolve(response.access_token);
            }
          },
          error_callback: (error) =>
            reject(
              new GoogleSheetsError(
                error.type === 'popup_failed_to_open'
                  ? 'Il browser ha bloccato la finestra di Google: consenti i popup e riprova.'
                  : 'Accesso a Google annullato.',
              ),
            ),
        })
        .requestAccessToken();
    });
  }

  /** Crea un nuovo foglio nel Drive dell'utente e ne restituisce l'indirizzo. */
  async createSpreadsheet(token: string, title: string, rows: string[][]): Promise<string> {
    // stringValue + formato testo: niente diventa formula e gli zeri iniziali restano.
    const rowData = rows.map((row, index) => ({
      values: row.map((value) => ({
        userEnteredValue: { stringValue: value },
        userEnteredFormat: { numberFormat: { type: 'TEXT' }, textFormat: { bold: index === 0 } },
      })),
    }));

    const created = await this.call<{ spreadsheetUrl: string }>(token, SHEETS_API, {
      method: 'POST',
      body: JSON.stringify({
        properties: { title },
        sheets: [
          {
            properties: { title: 'Password', gridProperties: { frozenRowCount: 1 } },
            data: [{ startRow: 0, startColumn: 0, rowData }],
          },
        ],
      }),
    });
    return created.spreadsheetUrl;
  }

  /** Il testo delle celle di una scheda, riga per riga. */
  async readSpreadsheet(token: string, link: SheetLink): Promise<string[][]> {
    const base = `${SHEETS_API}/${encodeURIComponent(link.id)}`;
    const meta = await this.call<{ sheets: { properties: SheetProperties }[] }>(
      token,
      `${base}?fields=sheets.properties(sheetId,title)`,
    );
    const sheets = meta.sheets.map((sheet) => sheet.properties);
    const sheet = link.gid === null ? sheets[0] : sheets.find((s) => s.sheetId === link.gid);
    if (!sheet) {
      throw new GoogleSheetsError('La scheda indicata nel link non esiste più.');
    }

    const range = encodeURIComponent(`'${sheet.title.replaceAll("'", "''")}'`);
    const data = await this.call<{ values?: unknown[][] }>(token, `${base}/values/${range}`);
    return (data.values ?? []).map((row) => row.map((value) => String(value ?? '')));
  }

  private async call<T>(token: string, url: string, init: RequestInit = {}): Promise<T> {
    let response: Response;
    try {
      response = await fetch(url, {
        ...init,
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      });
    } catch {
      throw new GoogleSheetsError('Google non risponde. Controlla la connessione e riprova.');
    }
    if (!response.ok) {
      throw new GoogleSheetsError(failureMessage(response.status));
    }
    return (await response.json()) as T;
  }

  private identity(): GoogleIdentity | null {
    const view = this.document.defaultView as (Window & { google?: GoogleIdentity }) | null;
    return view?.google?.accounts?.oauth2 ? view.google : null;
  }
}

function failureMessage(status: number): string {
  switch (status) {
    case 401:
      return "L'autorizzazione di Google è scaduta. Riprova.";
    case 403:
      return "Google ha negato l'accesso: controlla di poter aprire il foglio e che la Google Sheets API sia attiva.";
    case 404:
      return 'Foglio non trovato: controlla il link.';
    case 400:
      return 'Google non riesce a leggere questo file. Se è un .xlsx caricato su Drive, salvalo come Foglio Google.';
    default:
      return 'Google ha avuto un problema. Riprova tra poco.';
  }
}
