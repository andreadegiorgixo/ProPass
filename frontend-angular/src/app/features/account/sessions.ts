import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';

import { errorMessage } from '../../core/api/api-error';
import { SessionDto } from '../../core/api/models';
import { SecurityApi } from '../../core/api/security-api';
import { Button } from '../../shared/ui/button';
import { Notice } from '../../shared/ui/notice';
import { ToastService } from '../../shared/ui/toast';

/** Le sessioni aperte sul proprio account, con la possibilità di chiuderle da qui. */
@Component({
  selector: 'pp-sessions',
  imports: [DatePipe, Button, Notice],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './account-forms.css',
  styles: `
    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-3);
      padding: var(--space-3) 0;
      border-bottom: 1px solid var(--color-border);
    }

    .here {
      margin-left: var(--space-2);
      padding: 0 var(--space-3);
      background: var(--color-accent);
      border-radius: var(--radius-pill);
      color: var(--color-on-accent);
      font-size: var(--text-14);
      font-weight: var(--weight-medium);
    }
  `,
  template: `
    @if (items(); as list) {
      <ul>
        @for (item of list; track item.id) {
          <li class="row">
            <div>
              <strong>{{ item.browser }}</strong>
              @if (item.corrente) {
                <span class="here">Questo</span>
              }
              <p class="note">
                {{ item.ip }} · ultimo uso {{ item.ultimoUso | date: 'd MMM, HH:mm' }}
              </p>
            </div>
            @if (!item.corrente) {
              <button ppButton variant="secondary" type="button" (click)="close(item)">
                Scollega
              </button>
            }
          </li>
        }
      </ul>
      @if (list.length > 1) {
        <button
          ppButton
          class="action"
          variant="danger-outline"
          type="button"
          (click)="closeOthers()"
        >
          Scollega tutti gli altri
        </button>
      }
    }
    @if (error(); as message) {
      <pp-notice tone="error">{{ message }}</pp-notice>
    }
  `,
})
export class Sessions {
  private readonly api = inject(SecurityApi);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly items = signal<SessionDto[] | null>(null);
  protected readonly error = signal<string | null>(null);

  constructor() {
    this.reload();
  }

  reload(): void {
    this.api
      .sessions()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => {
          this.items.set(items);
          this.error.set(null);
        },
        error: (error: unknown) =>
          this.error.set(errorMessage(error, 'Non riusciamo a leggere i dispositivi collegati.')),
      });
  }

  protected close(item: SessionDto): void {
    this.run(this.api.closeSession(item.id), 'Dispositivo scollegato');
  }

  protected closeOthers(): void {
    this.run(this.api.closeOtherSessions(), 'Gli altri dispositivi sono stati scollegati');
  }

  private run(action: Observable<void>, done: string): void {
    action.subscribe({
      next: () => {
        this.toast.success(done);
        this.reload();
      },
      error: (error: unknown) => {
        this.toast.error(errorMessage(error, 'Operazione non riuscita. Riprova.'));
        this.reload();
      },
    });
  }
}
