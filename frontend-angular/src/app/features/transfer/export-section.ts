import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  inject,
  input,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

import { AccountApi } from '../../core/api/account-api';
import { errorMessage, errorStatus } from '../../core/api/api-error';
import { PasswordDto } from '../../core/api/models';
import { SessionService } from '../../core/session/session-service';
import { saveFile, today } from '../../shared/download';
import { focusFirstInvalid, passwordsMatch, visibleError } from '../../shared/forms/form-helpers';
import { Button } from '../../shared/ui/button';
import { ConfirmService } from '../../shared/ui/confirm';
import { Field } from '../../shared/ui/field';
import { Icon } from '../../shared/ui/icon';
import { Notice } from '../../shared/ui/notice';
import { PasswordInput } from '../../shared/ui/password-input';
import { ToastService } from '../../shared/ui/toast';
import { VaultService } from '../vault/vault-service';
import { BACKUP_MIN_PASSWORD, Backup } from './backup';
import { toCsv } from './csv';
import { GoogleSheets, SCOPE_CREATE } from './google-sheets';
import { exportTable, writeWorkbook } from './spreadsheet';

export type Format = 'backup' | 'excel' | 'csv' | 'google';

const FORMATS: readonly { value: Format; label: string }[] = [
  { value: 'backup', label: 'Backup cifrato' },
  { value: 'excel', label: 'Excel' },
  { value: 'csv', label: 'CSV' },
  { value: 'google', label: 'Google Fogli' },
];

/** Esportazione del vault, preparata nel browser: backup cifrato, Excel, CSV o Foglio Google. */
@Component({
  selector: 'pp-export-section',
  imports: [ReactiveFormsModule, Button, Field, Icon, Notice, PasswordInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './export-section.css',
  template: `
    <form class="form" [formGroup]="form" (submit)="submit($event)" novalidate>
      <fieldset class="formats">
        <legend class="sr-only">Formato</legend>
        @for (option of formats; track option.value) {
          <label class="format" [class.format--active]="format() === option.value">
            <input
              class="sr-only"
              type="radio"
              name="export-format"
              [value]="option.value"
              [checked]="format() === option.value"
              [disabled]="busy()"
              (change)="choose(option.value)"
            />
            {{ option.label }}
          </label>
        }
      </fieldset>

      @if (format() === 'backup') {
        <p class="muted">
          Un file che si apre solo con la password che scegli adesso, anche su un altro account. È
          la copia consigliata. Se dimentichi quella password, il file non si recupera.
        </p>
      } @else {
        <pp-notice>
          Il file esportato contiene tutte le password <strong>in chiaro</strong>: chi lo apre le
          legge. Conservalo solo il tempo necessario e non condividerlo.
        </pp-notice>
      }

      @if (format() === 'google' && !googleClientId()) {
        <p class="muted">
          Il collegamento diretto non è configurato: scarica il file Excel, caricalo su Google Drive
          e aprilo con Fogli Google.
        </p>
      } @else if (format() === 'google' && !google.ready()) {
        <p class="muted">Collegati a Google per creare il foglio direttamente nel tuo Drive.</p>
        <button
          ppButton
          class="action"
          variant="secondary"
          type="button"
          [loading]="connecting()"
          [disabled]="connecting()"
          (click)="connectGoogle()"
        >
          Collega Google Fogli
        </button>
      } @else {
        <pp-field label="Password principale" [error]="passwordError()">
          <pp-password-input formControlName="password" autocomplete="current-password" />
        </pp-field>

        @if (format() === 'backup') {
          <div class="pair" formGroupName="backup">
            <pp-field
              label="Password del backup"
              [error]="backupError()"
              [hint]="'Almeno ' + minBackup + ' caratteri.'"
            >
              <pp-password-input formControlName="password" autocomplete="new-password" />
            </pp-field>
            <pp-field label="Ripeti la password del backup" [error]="confirmError()">
              <pp-password-input formControlName="confirm" autocomplete="new-password" />
            </pp-field>
          </div>
        }
        @if (format() === 'csv') {
          <label class="check">
            <input
              type="checkbox"
              [checked]="understood()"
              (change)="understood.set($any($event.target).checked)"
            />
            Ho capito che il file CSV non è protetto in alcun modo
          </label>
        }
        @if (format() === 'google') {
          <p class="muted">
            Il foglio nasce privato nel tuo Drive. ProPass può accedere solo ai file che crea.
          </p>
        }

        <button
          ppButton
          class="action"
          type="submit"
          [loading]="busy()"
          [disabled]="busy() || (format() === 'csv' && !understood())"
        >
          <pp-icon [name]="format() === 'google' ? 'sheet' : 'download'" />
          {{ actionLabel() }}
        </button>
      }

      @if (error(); as message) {
        <pp-notice tone="error">{{ message }}</pp-notice>
      }
      @if (sheetUrl(); as url) {
        <a class="created" [href]="url" target="_blank" rel="noopener noreferrer">
          Apri il foglio creato
          <pp-icon name="external" [size]="16" />
        </a>
      }
    </form>
  `,
})
export class ExportSection {
  /** ID client Google; null = collegamento diretto non configurato. */
  readonly googleClientId = input<string | null>(null);

  private readonly vault = inject(VaultService);
  private readonly session = inject(SessionService);
  private readonly accountApi = inject(AccountApi);
  private readonly backup = inject(Backup);
  protected readonly google = inject(GoogleSheets);
  private readonly confirms = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly builder = inject(NonNullableFormBuilder);
  protected readonly form = this.builder.group({
    password: ['', Validators.required],
    backup: this.builder.group(
      {
        password: ['', [Validators.required, Validators.minLength(BACKUP_MIN_PASSWORD)]],
        confirm: ['', Validators.required],
      },
      { validators: passwordsMatch },
    ),
  });

  protected readonly formats = FORMATS;
  protected readonly minBackup = BACKUP_MIN_PASSWORD;
  protected readonly format = signal<Format>('backup');
  protected readonly understood = signal(false);
  protected readonly busy = signal(false);
  protected readonly connecting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly wrongPassword = signal<string | null>(null);
  protected readonly sheetUrl = signal<string | null>(null);

  constructor() {
    this.form.controls.password.valueChanges.subscribe(() => this.wrongPassword.set(null));
  }

  protected actionLabel(): string {
    switch (this.format()) {
      case 'backup':
        return 'Scarica il backup';
      case 'excel':
        return 'Scarica Excel (.xlsx)';
      case 'csv':
        return 'Scarica CSV';
      case 'google':
        return 'Crea un Foglio Google';
    }
  }

  protected choose(format: Format): void {
    this.format.set(format);
    this.understood.set(false);
    this.error.set(null);
    this.sheetUrl.set(null);
    this.form.controls.backup.reset();
  }

  protected passwordError(): string | null {
    return (
      this.wrongPassword() ??
      visibleError(this.form.controls.password, {
        required: 'Inserisci la password principale.',
      })
    );
  }

  protected backupError(): string | null {
    return visibleError(this.form.controls.backup.controls.password, {
      required: 'Scegli la password del backup.',
      minlength: `Almeno ${BACKUP_MIN_PASSWORD} caratteri.`,
    });
  }

  protected confirmError(): string | null {
    const group = this.form.controls.backup;
    const confirm = group.controls.confirm;
    if (!confirm.touched) {
      return null;
    }
    if (confirm.hasError('required')) {
      return 'Ripeti la password del backup.';
    }
    return group.hasError('mismatch') ? 'Le password non coincidono.' : null;
  }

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

  protected submit(event: Event): void {
    event.preventDefault();
    const format = this.format();
    if (this.busy() || !this.check(format)) {
      return;
    }
    if (format === 'google') {
      const clientId = this.googleClientId();
      if (!clientId || !this.google.ready()) {
        return;
      }
      // La richiesta di autorizzazione parte subito, dentro il click: dopo un'attesa il popup si blocca.
      const authorization = this.google.authorize(clientId, SCOPE_CREATE);
      // Se la password risulta sbagliata, un rifiuto di Google non resta senza ascoltatori.
      authorization.catch(() => undefined);
      this.sheetUrl.set(null);
      void this.run(async (items) => {
        const url = await this.google.createSpreadsheet(
          await authorization,
          `ProPass, password ${today()}`,
          exportTable(items),
        );
        this.sheetUrl.set(url);
        this.toast.success('Foglio Google creato');
      });
      return;
    }
    if (format === 'csv') {
      void this.confirmCsv();
      return;
    }
    const backupPassword = this.form.controls.backup.controls.password.value;
    void this.run(async (items) => {
      if (format === 'backup') {
        const file = await this.backup.create(items, backupPassword);
        this.save(
          new Blob([JSON.stringify(file)], { type: 'application/json' }),
          `propass-backup-${today()}.json`,
        );
        this.toast.success('Backup scaricato');
      } else {
        this.save(
          await writeWorkbook(exportTable(items).slice(1)),
          `propass-password-${today()}.xlsx`,
        );
        this.toast.success('File Excel scaricato');
      }
    });
  }

  /** Il CSV è il formato più esposto: oltre alla spunta serve una seconda conferma. */
  private async confirmCsv(): Promise<void> {
    if (!this.understood()) {
      return;
    }
    const confirmed = await this.confirms.confirm({
      title: 'Scaricare le password in chiaro?',
      message:
        'Chiunque apra il file le legge tutte. Anche la cartella Download e i servizi di sincronizzazione ne avranno una copia.',
      confirmLabel: 'Scarica in chiaro',
      destructive: true,
    });
    if (!confirmed) {
      return;
    }
    await this.run(async (items) => {
      this.save(
        new Blob([toCsv(exportTable(items))], { type: 'text/csv;charset=utf-8' }),
        `propass-password-${today()}.csv`,
      );
      this.understood.set(false);
      this.toast.success('File CSV scaricato');
    });
  }

  private save(content: Blob, name: string): void {
    saveFile(this.document, content, name);
  }

  private check(format: Format): boolean {
    const password = this.form.controls.password;
    const valid = password.valid && (format !== 'backup' || this.form.controls.backup.valid);
    if (valid) {
      return true;
    }
    password.markAsTouched();
    if (format === 'backup') {
      this.form.controls.backup.markAllAsTouched();
    }
    focusFirstInvalid(this.host.nativeElement, this.injector);
    return false;
  }

  /** Prima si ricontrolla la password principale, anche sul server, che annota l'esportazione. */
  private async run(action: (items: PasswordDto[]) => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.wrongPassword.set(null);
    try {
      const key = await this.session.accessKey(this.form.controls.password.value);
      await firstValueFrom(this.accountApi.confirmExport(key));
      const items = await firstValueFrom(this.vault.listAll());
      await action(items);
      // A cose fatte le password non restano scritte nei campi.
      this.form.reset();
    } catch (error: unknown) {
      if (errorStatus(error) === 403) {
        this.wrongPassword.set(errorMessage(error, 'Password non corretta.'));
        this.form.controls.password.markAsTouched();
        focusFirstInvalid(this.host.nativeElement, this.injector);
      } else {
        this.error.set(describe(error));
      }
    } finally {
      this.busy.set(false);
    }
  }
}

function describe(error: unknown): string {
  return errorMessage(error, 'Non è stato possibile esportare le password.');
}
