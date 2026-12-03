import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';

import { SecureClipboard } from '../../shared/secure-clipboard';
import { saveFile, today } from '../../shared/download';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';

/** La chiave di recupero, mostrata una volta sola: si va avanti solo confermando di averla salvata. */
@Component({
  selector: 'pp-recovery-key',
  imports: [Button, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--space-5);
    }

    .key {
      padding: var(--space-5);
      background: var(--color-primary-soft);
      border-radius: var(--radius-search);
      font-family: var(--font-password);
      font-size: var(--text-18);
      line-height: 1.8;
      word-spacing: 0.35em;
      overflow-wrap: anywhere;
      user-select: all;
    }

    .tools {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-3);
    }

    .confirm {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      min-height: var(--icon-button-size);
      font-weight: var(--weight-medium);
      cursor: pointer;
    }

    .confirm input {
      flex: none;
      width: 1.25rem;
      height: 1.25rem;
      accent-color: var(--color-primary);
    }
  `,
  template: `
    <p>
      Se dimentichi la password principale, è l'unico modo per rientrare. La vedi solo adesso:
      salvala fuori da questo computer, per esempio stampata o in un altro posto sicuro.
    </p>
    <p class="key" data-testid="recovery-key">{{ spaced() }}</p>
    <div class="tools">
      <button ppButton variant="secondary" type="button" (click)="download()">
        <pp-icon name="download" />
        Scarica come testo
      </button>
      <button ppButton variant="ghost" type="button" (click)="copy()">
        <pp-icon name="copy" />
        Copia
      </button>
    </div>
    <label class="confirm">
      <input
        type="checkbox"
        [checked]="saved()"
        (change)="saved.set($any($event.target).checked)"
      />
      Ho salvato la chiave di recupero in un posto sicuro
    </label>
    <button
      ppButton
      class="done"
      type="button"
      [loading]="busy()"
      [disabled]="!saved() || busy()"
      (click)="confirmed.emit()"
    >
      {{ action() }}
    </button>
  `,
})
export class RecoveryKey {
  readonly key = input.required<string>();
  readonly email = input('');
  readonly action = input('Continua');
  readonly busy = input(false);
  readonly confirmed = output<void>();

  private readonly clipboard = inject(SecureClipboard);
  private readonly document = inject(DOCUMENT);

  /** Con una chiave nuova si riparte senza spunta. */
  protected readonly saved = linkedSignal({ source: this.key, computation: () => false });

  protected spaced(): string {
    return this.key().replaceAll('-', ' ');
  }

  protected copy(): void {
    this.clipboard.copy(this.key());
  }

  protected download(): void {
    const lines = [
      'ProPass, chiave di recupero',
      ...(this.email() ? [`Account: ${this.email()}`] : []),
      `Creata il ${today()}`,
      '',
      this.key(),
      '',
      'Chi ha questa chiave può reimpostare la password principale: conservala al sicuro.',
      'Se perdi sia la password sia questa chiave, i dati non si possono recuperare.',
    ];
    saveFile(
      this.document,
      new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }),
      'propass-chiave-di-recupero.txt',
    );
  }
}
