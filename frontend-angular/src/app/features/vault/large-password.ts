import { DIALOG_DATA, Dialog, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { charKind } from '../../shared/text';
import { Button } from '../../shared/ui/button';

export interface LargePasswordData {
  name: string;
  password: string;
}

/** La password a caratteri grandi e numerati, comoda da ricopiare su un altro dispositivo. */
@Component({
  selector: 'pp-large-password',
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: block;
      max-height: calc(100dvh - 4rem);
      padding: var(--space-8) var(--space-6) var(--space-6);
      overflow-y: auto;
    }

    .title {
      font-size: var(--text-24);
      overflow-wrap: anywhere;
    }

    .chars {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      margin-top: var(--space-6);
    }

    .char {
      display: flex;
      flex-direction: column;
      align-items: center;
      min-width: 2.75rem;
      padding: var(--space-2) var(--space-1);
      border-radius: 10px;
      background: var(--color-surface-muted);
    }

    .glyph {
      font-family: var(--font-password);
      font-size: var(--text-32);
      line-height: 1.2;
      white-space: pre;
    }

    .index {
      color: var(--color-text-muted);
      font-size: var(--text-14);
    }

    /* Cifre e simboli si distinguono anche per lo sfondo, non solo per il colore. */
    .char[data-kind='digit'] {
      background: var(--color-primary-tint);
      color: var(--color-primary-text);
    }

    .char[data-kind='symbol'] {
      background: var(--color-accent);
      color: var(--color-on-accent);
    }

    .char[data-kind='digit'] .index,
    .char[data-kind='symbol'] .index {
      color: inherit;
    }

    .actions {
      display: flex;
      justify-content: flex-end;
      margin-top: var(--space-8);
    }
  `,
  template: `
    <h2 id="pp-large-title" class="title">{{ data.name }}</h2>
    <p class="sr-only">Password: {{ data.password }}</p>
    <ol class="chars" aria-hidden="true">
      @for (char of chars; track $index) {
        <li class="char" [attr.data-kind]="char.kind">
          <span class="glyph">{{ char.value }}</span>
          <span class="index">{{ $index + 1 }}</span>
        </li>
      }
    </ol>
    <div class="actions">
      <button ppButton type="button" data-autofocus (click)="ref.close()">Chiudi</button>
    </div>
  `,
})
export class LargePassword {
  protected readonly data = inject<LargePasswordData>(DIALOG_DATA);
  protected readonly ref = inject(DialogRef);
  protected readonly chars = Array.from(this.data.password, (value) => ({
    value,
    kind: charKind(value),
  }));
}

export function openLargePassword(dialog: Dialog, data: LargePasswordData): void {
  dialog.open(LargePassword, {
    data,
    ariaModal: true,
    ariaLabelledBy: 'pp-large-title',
    panelClass: 'pp-dialog',
    backdropClass: 'pp-backdrop',
    width: '40rem',
    maxWidth: 'calc(100vw - 2rem)',
    autoFocus: '[data-autofocus]',
    restoreFocus: true,
  });
}
