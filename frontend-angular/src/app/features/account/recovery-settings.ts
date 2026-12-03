import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

import { errorMessage } from '../../core/api/api-error';
import { SessionService } from '../../core/session/session-service';
import { Button } from '../../shared/ui/button';
import { Field } from '../../shared/ui/field';
import { Notice } from '../../shared/ui/notice';
import { PasswordInput } from '../../shared/ui/password-input';
import { ToastService } from '../../shared/ui/toast';
import { RecoveryKey } from '../auth/recovery-key';

/** Una chiave di recupero nuova, per quando la vecchia è persa o l'ha vista qualcun altro. */
@Component({
  selector: 'pp-recovery-settings',
  imports: [ReactiveFormsModule, Button, Field, Notice, PasswordInput, RecoveryKey],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './account-forms.css',
  template: `
    @if (key(); as value) {
      <pp-notice>La chiave precedente non vale più: salva questa.</pp-notice>
      <pp-recovery-key
        [key]="value"
        [email]="session.account()?.email ?? ''"
        action="Ho finito"
        (confirmed)="done()"
      />
    } @else {
      <form (submit)="submit($event)" novalidate>
        <pp-field label="Password principale" [error]="error()">
          <pp-password-input [formControl]="password" autocomplete="current-password" />
        </pp-field>
        <button
          ppButton
          class="action"
          variant="secondary"
          type="submit"
          [loading]="busy()"
          [disabled]="busy()"
        >
          Crea una nuova chiave
        </button>
      </form>
    }
  `,
})
export class RecoverySettings {
  protected readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);

  protected readonly password = inject(NonNullableFormBuilder).control('');
  protected readonly key = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    this.password.valueChanges.subscribe(() => this.error.set(null));
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) {
      return;
    }
    if (this.password.value === '') {
      this.error.set('Inserisci la password principale.');
      return;
    }
    this.busy.set(true);
    try {
      const key = await firstValueFrom(this.session.renewRecoveryKey(this.password.value));
      this.password.reset();
      this.key.set(key);
    } catch (error: unknown) {
      this.error.set(errorMessage(error, 'Non è stato possibile creare la chiave.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected done(): void {
    this.key.set(null);
    this.toast.success('Nuova chiave di recupero attiva');
  }
}
