import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { Observable, finalize } from 'rxjs';

import { errorMessage } from '../../core/api/api-error';
import { PasswordStoricoDto } from '../../core/api/models';
import { SecureClipboard } from '../../shared/secure-clipboard';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { IconButton } from '../../shared/ui/icon-button';

/** Password precedenti di una voce. Si chiedono al server solo se l'utente le vuole vedere. */
@Component({
  selector: 'pp-password-history',
  imports: [DatePipe, Button, Icon, IconButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
    }

    .title {
      font-size: var(--text-16);
    }

    .entry {
      display: flex;
      align-items: center;
      gap: var(--space-1);
      border-bottom: 1px solid var(--color-border);
    }

    .value {
      flex: 1 1 auto;
      min-width: 0;
      padding: var(--space-2) 0;
      overflow-wrap: anywhere;
    }

    code {
      display: block;
      font-family: var(--font-password);
      font-size: var(--text-14);
    }

    .date,
    .empty {
      color: var(--color-text-muted);
      font-size: var(--text-14);
    }

    .error {
      color: var(--color-danger);
    }

    button[ppButton] {
      align-self: flex-start;
    }
  `,
  template: `
    @if (entries(); as list) {
      <h3 class="title">Password precedenti</h3>
      @if (list.length === 0) {
        <p class="empty">Questa password non è mai stata cambiata.</p>
      }
      <ul>
        @for (entry of list; track $index) {
          <li class="entry">
            <span class="value">
              <code>{{ shown() === $index ? entry.password : mask }}</code>
              <span class="date"
                >usata fino al {{ entry.sostituitaIl | date: 'd MMM y, HH:mm' }}</span
              >
            </span>
            <button
              ppIconButton
              type="button"
              [label]="shown() === $index ? 'Nascondi' : 'Mostra'"
              [attr.aria-pressed]="shown() === $index"
              (click)="shown.set(shown() === $index ? -1 : $index)"
            >
              <pp-icon [name]="shown() === $index ? 'eye-off' : 'eye'" />
            </button>
            <button ppIconButton type="button" label="Copia" (click)="copy(entry.password)">
              <pp-icon name="copy" />
            </button>
          </li>
        }
      </ul>
    } @else {
      <button ppButton type="button" variant="ghost" [loading]="loading()" (click)="fetch()">
        Mostra le password precedenti
      </button>
    }
    @if (error(); as message) {
      <p class="error" role="alert">{{ message }}</p>
    }
  `,
})
export class PasswordHistory {
  private readonly clipboard = inject(SecureClipboard);

  readonly load = input.required<() => Observable<PasswordStoricoDto[]>>();

  protected readonly entries = signal<PasswordStoricoDto[] | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly shown = signal(-1);
  protected readonly mask = '••••••••••';

  protected fetch(): void {
    if (this.loading()) {
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.load()()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (entries) => this.entries.set(entries),
        error: (error: unknown) =>
          this.error.set(errorMessage(error, 'Non riusciamo a caricare la cronologia.')),
      });
  }

  protected copy(value: string): void {
    this.clipboard.copy(value);
  }
}
