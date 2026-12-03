import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';

import { errorMessage } from '../../core/api/api-error';
import { SessionService } from '../../core/session/session-service';
import { Button } from '../../shared/ui/button';
import { Field, InputDirective } from '../../shared/ui/field';
import { Notice } from '../../shared/ui/notice';
import { PasswordInput } from '../../shared/ui/password-input';

const WORD = 'ELIMINA';

/** Eliminare l'account chiede la password e la parola scritta per intero: non si fa per sbaglio. */
@Component({
  selector: 'pp-delete-account',
  imports: [ReactiveFormsModule, Button, Field, InputDirective, PasswordInput, Notice],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './account-forms.css',
  template: `
    @if (!open()) {
      <button
        ppButton
        class="action"
        variant="danger-outline"
        type="button"
        (click)="open.set(true)"
      >
        Elimina account
      </button>
    } @else {
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <pp-field label="Password principale">
          <pp-password-input formControlName="password" autocomplete="current-password" />
        </pp-field>
        <pp-field [label]="'Scrivi ' + word + ' per confermare'">
          <input
            ppInput
            type="text"
            formControlName="confirm"
            autocomplete="off"
            spellcheck="false"
          />
        </pp-field>
        <div class="actions">
          <button
            ppButton
            variant="danger"
            type="submit"
            [loading]="busy()"
            [disabled]="!ready() || busy()"
          >
            Elimina per sempre
          </button>
          <button ppButton variant="ghost" type="button" (click)="cancel()">Annulla</button>
        </div>
      </form>
    }
    @if (error(); as message) {
      <pp-notice tone="error">{{ message }}</pp-notice>
    }
  `,
})
export class DeleteAccount {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);

  protected readonly word = WORD;
  protected readonly form = inject(NonNullableFormBuilder).group({ password: [''], confirm: [''] });
  protected readonly open = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected ready(): boolean {
    const { password, confirm } = this.form.getRawValue();
    return password !== '' && confirm === WORD;
  }

  protected cancel(): void {
    this.form.reset();
    this.error.set(null);
    this.open.set(false);
  }

  protected submit(): void {
    if (!this.ready() || this.busy()) {
      return;
    }
    const { password, confirm } = this.form.getRawValue();
    this.busy.set(true);
    this.error.set(null);
    this.session
      .deleteAccount({ password, conferma: confirm })
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: () => {
          this.session.notice.set('Il tuo account è stato eliminato.');
          void this.router.navigate(['/login']);
        },
        error: (error: unknown) =>
          this.error.set(errorMessage(error, "Non è stato possibile eliminare l'account.")),
      });
  }
}
