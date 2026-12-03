import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  inject,
  output,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

import { errorMessage, errorStatus } from '../../core/api/api-error';
import { WrongPasswordError } from '../../core/crypto/key-service';
import { SessionService } from '../../core/session/session-service';
import { focusFirstInvalid, visibleError } from '../../shared/forms/form-helpers';
import { Button } from '../../shared/ui/button';
import { Field } from '../../shared/ui/field';
import { Notice } from '../../shared/ui/notice';
import { PasswordInput } from '../../shared/ui/password-input';
import { ToastService } from '../../shared/ui/toast';
import { MasterFields } from '../auth/master-fields';
import { MasterPasswordGate, masterPasswordForm } from '../auth/master-password';

/** Cambio della password principale: le voci restano come sono, si riavvolge la chiave del vault. */
@Component({
  selector: 'pp-change-password',
  imports: [ReactiveFormsModule, Button, Field, Notice, PasswordInput, MasterFields],
  providers: [MasterPasswordGate],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './account-forms.css',
  template: `
    <form (submit)="submit($event)" novalidate>
      <pp-field label="Password attuale" [error]="currentError()">
        <pp-password-input [formControl]="current" autocomplete="current-password" />
      </pp-field>

      <pp-master-fields [form]="master" label="Nuova password" />

      <button ppButton class="action" type="submit" [loading]="busy()" [disabled]="busy()">
        Aggiorna password
      </button>

      @if (error(); as message) {
        <pp-notice tone="error">{{ message }}</pp-notice>
      }
    </form>
  `,
})
export class ChangePassword {
  readonly changed = output<void>();

  private readonly session = inject(SessionService);
  private readonly gate = inject(MasterPasswordGate);
  private readonly toast = inject(ToastService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly builder = inject(NonNullableFormBuilder);

  protected readonly current = this.builder.control('', Validators.required);
  protected readonly master = masterPasswordForm(this.builder);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  private readonly rejected = signal<string | null>(null);

  constructor() {
    this.current.valueChanges.subscribe(() => this.rejected.set(null));
  }

  protected currentError(): string | null {
    return (
      this.rejected() ?? visibleError(this.current, { required: 'Inserisci la password attuale.' })
    );
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) {
      return;
    }
    if (this.current.invalid || this.master.invalid) {
      this.current.markAsTouched();
      this.master.markAllAsTouched();
      focusFirstInvalid(this.host.nativeElement, this.injector);
      return;
    }
    const { password } = this.master.getRawValue();
    this.busy.set(true);
    this.error.set(null);
    try {
      if (!(await this.gate.allows(password))) {
        return;
      }
      await firstValueFrom(this.session.changePassword(this.current.value, password));
      this.current.reset();
      this.master.reset();
      this.toast.success('Password aggiornata. Gli altri dispositivi sono stati scollegati.');
      this.changed.emit();
    } catch (error: unknown) {
      if (error instanceof WrongPasswordError || errorStatus(error) === 403) {
        this.rejected.set(errorMessage(error, 'La password non è corretta.'));
        this.current.markAsTouched();
        focusFirstInvalid(this.host.nativeElement, this.injector);
      } else {
        this.error.set(errorMessage(error, 'Non è stato possibile aggiornare la password.'));
      }
    } finally {
      this.busy.set(false);
    }
  }
}
