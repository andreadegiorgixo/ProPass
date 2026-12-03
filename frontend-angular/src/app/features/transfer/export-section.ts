import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  inject,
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
import { Icon, IconName } from '../../shared/ui/icon';
import { Notice } from '../../shared/ui/notice';
import { PasswordInput } from '../../shared/ui/password-input';
import { ToastService } from '../../shared/ui/toast';
import { VaultService } from '../vault/vault-service';
import { BACKUP_MIN_PASSWORD, Backup } from './backup';
import { toCsv } from './csv';
import { exportTable, writeWorkbook } from './spreadsheet';

export type Format = 'excel' | 'csv' | 'backup';

const FORMATS: readonly {
  value: Format;
  label: string;
  extension: string;
  icon: IconName;
  text: string;
}[] = [
  {
    value: 'excel',
    label: 'Excel',
    extension: '.xlsx',
    icon: 'sheet',
    text: 'Un foglio ordinato, da aprire con Excel, Numbers o LibreOffice.',
  },
  {
    value: 'csv',
    label: 'CSV',
    extension: '.csv',
    icon: 'file-text',
    text: 'Testo semplice, per passare a un altro gestore di password.',
  },
  {
    value: 'backup',
    label: 'Backup cifrato',
    extension: '.json',
    icon: 'lock',
    text: 'Si apre solo con la password che scegli: la copia più sicura.',
  },
];

/** Esportazione del vault, preparata nel browser: Excel, CSV o backup cifrato. */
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
              [attr.aria-describedby]="'format-' + option.value"
              [attr.aria-label]="option.label"
              (change)="choose(option.value)"
            />
            <span class="mark"><pp-icon [name]="option.icon" [size]="24" /></span>
            <span class="format-name">
              {{ option.label }}
              <span class="extension">{{ option.extension }}</span>
            </span>
            <span class="format-text" [id]="'format-' + option.value">{{ option.text }}</span>
            <span class="tick" aria-hidden="true"><pp-icon name="check" [size]="16" /></span>
          </label>
        }
      </fieldset>

      @if (format() === 'backup') {
        <p class="muted">
          Il backup si riapre anche su un altro account. Se dimentichi la sua password, il file non
          si recupera.
        </p>
      } @else {
        <pp-notice>
          Il file esportato contiene tutte le password <strong>in chiaro</strong>: chi lo apre le
          legge. Conservalo solo il tempo necessario e non condividerlo.
        </pp-notice>
      }

      <div class="fields">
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
        <button
          ppButton
          class="action"
          type="submit"
          [loading]="busy()"
          [disabled]="busy() || (format() === 'csv' && !understood())"
        >
          <pp-icon name="download" />
          {{ actionLabel() }}
        </button>
      </div>

      @if (error(); as message) {
        <pp-notice tone="error">{{ message }}</pp-notice>
      }
    </form>
  `,
})
export class ExportSection {
  private readonly vault = inject(VaultService);
  private readonly session = inject(SessionService);
  private readonly accountApi = inject(AccountApi);
  private readonly backup = inject(Backup);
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
  protected readonly format = signal<Format>('excel');
  protected readonly understood = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly wrongPassword = signal<string | null>(null);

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
    }
  }

  protected choose(format: Format): void {
    this.format.set(format);
    this.understood.set(false);
    this.error.set(null);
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

  protected submit(event: Event): void {
    event.preventDefault();
    const format = this.format();
    if (this.busy() || !this.check(format)) {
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
          `youpass-backup-${today()}.json`,
        );
        this.toast.success('Backup scaricato');
      } else {
        this.save(
          await writeWorkbook(exportTable(items).slice(1)),
          `youpass-password-${today()}.xlsx`,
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
        `youpass-password-${today()}.csv`,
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
