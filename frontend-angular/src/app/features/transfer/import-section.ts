import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { UserError, errorMessage } from '../../core/api/api-error';
import { saveFile, today } from '../../shared/download';
import { Button } from '../../shared/ui/button';
import { Field, InputDirective } from '../../shared/ui/field';
import { Icon } from '../../shared/ui/icon';
import { Notice } from '../../shared/ui/notice';
import { PasswordInput } from '../../shared/ui/password-input';
import { VaultService } from '../vault/vault-service';
import { Backup, BackupFile } from './backup';
import { decodeText, parseCsv, toCsv } from './csv';
import { GoogleSheets, SCOPE_READ, parseSheetLink } from './google-sheets';
import { PreviewRow, RowState, Strategy, planImport, previewRows } from './import-engine';
import { byAttention, changesFor, countRows, outcomeText } from './import-summary';
import { readWorkbook, writeWorkbook } from './spreadsheet';
import {
  COLUMNS,
  Column,
  HEADER_SEARCH,
  ImportRow,
  MAX_ROWS,
  Mapping,
  SourceTable,
  findTable,
  ignoredColumns,
  rowsFrom,
} from './table';

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
const EXTENSIONS = ['.xlsx', '.csv', '.tsv', '.txt', '.json'];

const STATE_LABELS: Record<RowState, string> = {
  NUOVA: 'Nuova',
  DIVERSA: 'Diversa',
  IDENTICA: 'Già presente',
  ERRORE: 'Da correggere',
};

interface Preview {
  source: string;
  rows: PreviewRow[];
  ignored: string[];
  preset: string | null;
  /** Presente se le colonne si possono riabbinare. */
  table: SourceTable | null;
}

type Step =
  | { name: 'choose' }
  | { name: 'unlock'; source: string; file: BackupFile }
  | { name: 'mapping'; source: string; table: SourceTable }
  | ({ name: 'preview' } & Preview)
  | { name: 'done'; text: string; discarded: PreviewRow[] };

/**
 * Importazione tutta nel browser: scelta del file o del foglio, eventuale abbinamento delle
 * colonne, anteprima, esito. Il server riceve solo voci già cifrate.
 */
@Component({
  selector: 'pp-import-section',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Button,
    Field,
    InputDirective,
    Icon,
    Notice,
    PasswordInput,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './import-section.css',
  templateUrl: './import-section.html',
})
export class ImportSection {
  /** ID client Google; null = collegamento diretto non configurato. */
  readonly googleClientId = input<string | null>(null);

  private readonly vault = inject(VaultService);
  private readonly backup = inject(Backup);
  protected readonly google = inject(GoogleSheets);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);

  protected readonly backupPassword = new FormControl('', { nonNullable: true });
  protected readonly step = signal<Step>({ name: 'choose' });
  protected readonly mapping = signal<Mapping | null>(null);
  protected readonly strategy = signal<Strategy>('SALTA');
  protected readonly reading = signal(false);
  protected readonly importing = signal(false);
  protected readonly connecting = signal(false);
  protected readonly dragging = signal(false);
  protected readonly error = signal<string | null>(null);

  private readonly previewed = computed(() => {
    const step = this.step();
    return step.name === 'preview' ? step.rows : [];
  });
  protected readonly counts = computed(() => countRows(this.previewed()));
  protected readonly rows = computed(() => byAttention(this.previewed()));
  protected readonly changes = computed(() => changesFor(this.counts(), this.strategy()));

  protected readonly columns = COLUMNS;
  protected readonly stateLabels = STATE_LABELS;
  protected readonly accept = EXTENSIONS.join(',');
  protected readonly strategies: readonly { value: Strategy; label: string }[] = [
    { value: 'SALTA', label: 'Tieni quelle salvate' },
    { value: 'AGGIORNA', label: 'Sostituisci password e note' },
    { value: 'AGGIUNGI', label: 'Aggiungile come voci in più' },
  ];

  /** Titolo del passo corrente: riceve il focus quando il contenuto cambia. */
  private readonly stepTitle = viewChild<ElementRef<HTMLElement>>('stepTitle');

  // ---------------------------------------------------------------- scelta del file

  protected onFileChosen(event: Event): void {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    // Azzerato: scegliendo di nuovo lo stesso file (corretto) l'evento deve ripartire.
    field.value = '';
    if (file) {
      void this.readFile(file);
    }
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    const file = event.dataTransfer?.files[0];
    if (file) {
      void this.readFile(file);
    }
  }

  async readFile(file: File): Promise<void> {
    if (this.reading()) {
      return;
    }
    const name = file.name.toLowerCase();
    if (!EXTENSIONS.some((extension) => name.endsWith(extension))) {
      this.error.set('Formato non supportato: usa un file .xlsx, .csv o un backup .json.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      this.error.set('Il file supera i 5 MB.');
      return;
    }
    await this.attempt(async () => {
      if (file.size === 0) {
        throw new UserError('Il file è vuoto.');
      }
      if (name.endsWith('.json')) {
        const backup = this.backup.parse(await file.text());
        this.go({ name: 'unlock', source: file.name, file: backup });
        return;
      }
      const sheets = name.endsWith('.xlsx')
        ? await readWorkbook(file)
        : [
            parseCsv(
              decodeText(new Uint8Array(await file.arrayBuffer())),
              MAX_ROWS + HEADER_SEARCH,
            ),
          ];
      await this.openTable(file.name, findTable(sheets));
    });
  }

  protected async downloadTemplate(): Promise<void> {
    this.error.set(null);
    try {
      saveFile(
        this.document,
        await writeWorkbook([], { instructions: true }),
        'propass-modello.xlsx',
      );
    } catch {
      this.error.set('Non è stato possibile preparare il modello.');
    }
  }

  protected async unlockBackup(event: Event): Promise<void> {
    event.preventDefault();
    const password = this.backupPassword.value;
    const step = this.step();
    if (step.name !== 'unlock' || this.reading()) {
      return;
    }
    if (password === '') {
      this.error.set('Inserisci la password del backup.');
      return;
    }
    await this.attempt(async () => {
      const rows = await this.backup.open(step.file, password);
      this.backupPassword.reset();
      await this.showPreview(step.source, rows, [], null, null);
    });
  }

  // ---------------------------------------------------------------- Google Fogli

  protected async connectGoogle(): Promise<void> {
    this.connecting.set(true);
    this.error.set(null);
    try {
      await this.google.load();
    } catch (error: unknown) {
      this.error.set(describe(error));
    } finally {
      this.connecting.set(false);
    }
  }

  protected readSheet(event: Event, text: string): void {
    event.preventDefault();
    const clientId = this.googleClientId();
    if (this.reading() || !clientId) {
      return;
    }
    const link = parseSheetLink(text);
    if (!link) {
      this.error.set(
        'Incolla il link completo di un Foglio Google (https://docs.google.com/spreadsheets/…).',
      );
      return;
    }
    // La richiesta di autorizzazione parte subito, dentro il click: dopo un'attesa il popup si blocca.
    const authorization = this.google.authorize(clientId, SCOPE_READ);
    void this.attempt(async () => {
      const values = await this.google.readSpreadsheet(await authorization, link);
      const lines = values
        .map((cells, index) => ({ number: index + 1, cells }))
        .filter((line) => line.cells.some((cell) => cell.trim() !== ''));
      if (lines.length === 0) {
        throw new UserError('Il foglio è vuoto.');
      }
      await this.openTable('Foglio Google', findTable([lines]));
    });
  }

  // ---------------------------------------------------------------- abbinamento colonne

  protected setColumn(column: Column, value: string): void {
    this.mapping.update((mapping) => mapping && { ...mapping, [column]: Number(value) });
    this.error.set(null);
  }

  protected editMapping(): void {
    const step = this.step();
    if (step.name === 'preview' && step.table) {
      this.go({ name: 'mapping', source: step.source, table: step.table });
    }
  }

  protected async applyMapping(event: Event): Promise<void> {
    event.preventDefault();
    const step = this.step();
    const mapping = this.mapping();
    if (step.name !== 'mapping' || !mapping || this.reading()) {
      return;
    }
    if (mapping.password < 0) {
      this.error.set('Indica quale colonna contiene la password.');
      return;
    }
    await this.attempt(() => this.previewTable(step.source, step.table, mapping));
  }

  // ---------------------------------------------------------------- anteprima ed esito

  protected async confirm(): Promise<void> {
    const step = this.step();
    if (step.name !== 'preview' || this.importing() || this.changes() === 0) {
      return;
    }
    this.importing.set(true);
    this.error.set(null);
    try {
      // Sul vault di adesso: nel frattempo può essere cambiato.
      const existing = await firstValueFrom(this.vault.listAll());
      const planned = planImport(step.rows, this.strategy(), existing);
      const result = await firstValueFrom(this.vault.importEntries(planned.plan));
      const discarded = step.rows.filter((row) => row.stato === 'ERRORE');
      // L'anteprima contiene password in chiaro: appena non serve si lascia andare.
      this.mapping.set(null);
      this.go({
        name: 'done',
        text: outcomeText(result.aggiunte, result.aggiornate, planned.saltate),
        discarded,
      });
    } catch (error: unknown) {
      this.error.set(errorMessage(error, 'Non è stato possibile importare le password.'));
    } finally {
      this.importing.set(false);
    }
  }

  /** Quali righe sono rimaste fuori e perché. Il report non contiene password. */
  protected downloadReport(rows: readonly PreviewRow[]): void {
    const report = [
      ['Riga', 'Nome', 'Motivo'],
      ...rows
        .filter((row) => row.stato === 'ERRORE')
        .map((row) => [String(row.riga), safeCell(row.nomePassword), row.errore ?? '']),
    ];
    saveFile(
      this.document,
      new Blob([toCsv(report)], { type: 'text/csv;charset=utf-8' }),
      `propass-righe-scartate-${today()}.csv`,
    );
  }

  protected restart(): void {
    this.mapping.set(null);
    this.backupPassword.reset();
    this.step.set({ name: 'choose' });
    this.error.set(null);
  }

  // ---------------------------------------------------------------- interno

  private async openTable(source: string, table: SourceTable): Promise<void> {
    this.mapping.set(table.mapping);
    if (table.recognized) {
      await this.previewTable(source, table, table.mapping);
    } else {
      this.go({ name: 'mapping', source, table });
    }
  }

  private previewTable(source: string, table: SourceTable, mapping: Mapping): Promise<void> {
    return this.showPreview(
      source,
      rowsFrom(table, mapping),
      ignoredColumns(table, mapping),
      table.preset,
      table,
    );
  }

  private async showPreview(
    source: string,
    rows: ImportRow[],
    ignored: string[],
    preset: string | null,
    table: SourceTable | null,
  ): Promise<void> {
    const existing = await firstValueFrom(this.vault.listAll());
    this.strategy.set('SALTA');
    this.go({
      name: 'preview',
      source,
      rows: previewRows(rows, existing),
      ignored,
      preset,
      table,
    });
  }

  private go(step: Step): void {
    this.step.set(step);
    afterNextRender(() => this.stepTitle()?.nativeElement.focus(), { injector: this.injector });
  }

  private async attempt(action: () => Promise<void>): Promise<void> {
    this.reading.set(true);
    this.error.set(null);
    try {
      await action();
    } catch (error: unknown) {
      this.error.set(describe(error));
    } finally {
      this.reading.set(false);
    }
  }
}

/** Il report si apre in un foglio di calcolo: un nome non deve diventare una formula. */
const safeCell = (value: string) => (/^[=+\-@\t\r]/.test(value) ? `'${value}` : value);

function describe(error: unknown): string {
  return errorMessage(error, 'Non è stato possibile leggere il file.');
}
