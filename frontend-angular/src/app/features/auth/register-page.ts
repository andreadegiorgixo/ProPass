import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { errorMessage, errorStatus } from '../../core/api/api-error';
import { AuthApi } from '../../core/api/auth-api';
import { publicInfo } from '../../core/api/info-api';
import { Registration, SessionService } from '../../core/session/session-service';
import { focusFirstInvalid, requiredText, visibleError } from '../../shared/forms/form-helpers';
import { Button } from '../../shared/ui/button';
import { Field, InputDirective } from '../../shared/ui/field';
import { Notice } from '../../shared/ui/notice';
import { MasterFields } from './master-fields';
import { MasterPasswordGate, masterPasswordForm } from './master-password';
import { RecoveryKey } from './recovery-key';

const MESSAGES = {
  username: {
    required: 'Inserisci uno username.',
    maxlength: 'Lo username può avere al massimo 50 caratteri.',
  },
  email: {
    required: 'Inserisci la tua email.',
    email: 'Inserisci un indirizzo email valido.',
  },
  accept: { required: 'Per registrarti devi accettare i termini e l’informativa.' },
} as const;

@Component({
  selector: 'pp-register-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Button,
    Field,
    InputDirective,
    Notice,
    MasterFields,
    RecoveryKey,
  ],
  providers: [MasterPasswordGate],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './auth-form.css',
  template: `
    @if (checkEmail()) {
      <h1 class="title">Controlla la tua email</h1>
      <div class="form">
        <p>
          Ti abbiamo scritto a <strong>{{ form.controls.email.value.trim() }}</strong
          >. Apri il link e inserisci la password principale per attivare l'account. Vale 24 ore.
        </p>
        <p class="hint">Non arriva? Guarda nella posta indesiderata, poi chiedine un altro.</p>
        <button
          ppButton
          variant="secondary"
          type="button"
          [loading]="resending()"
          (click)="resend()"
        >
          Invia di nuovo il link
        </button>
        @if (resent()) {
          <pp-notice>Se l'indirizzo è corretto, il nuovo link è in arrivo.</pp-notice>
        }
        @if (formError(); as message) {
          <pp-notice tone="error">{{ message }}</pp-notice>
        }
      </div>
      <p class="switch"><a routerLink="/login">Vai all'accesso</a></p>
    } @else if (done(); as registration) {
      <h1 class="title">La tua chiave di recupero</h1>
      <pp-recovery-key
        class="form"
        [key]="registration.recoveryKey"
        [email]="form.controls.email.value.trim()"
        [action]="registration.needsEmailCheck ? 'Continua' : 'Entra in ProPass'"
        (confirmed)="enter(registration)"
      />
    } @else if (info()?.registrazioniAperte === false) {
      <h1 class="title">Registrazioni chiuse</h1>
      <p class="form">In questo momento non si possono creare nuovi account.</p>
      <p class="switch">Hai già un account? <a routerLink="/login">Accedi</a></p>
    } @else {
      <h1 class="title">Crea il tuo account</h1>

      <form class="form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <pp-field label="Username" [error]="error('username')">
          <input
            ppInput
            type="text"
            formControlName="username"
            autocomplete="nickname"
            autocapitalize="off"
            spellcheck="false"
          />
        </pp-field>

        <pp-field label="Email" [error]="error('email') ?? emailTaken()">
          <input
            ppInput
            type="email"
            formControlName="email"
            autocomplete="email"
            inputmode="email"
            autocapitalize="off"
            spellcheck="false"
          />
        </pp-field>

        <pp-master-fields [form]="master" />

        <pp-notice>
          La password principale non lascia questo browser e nessuno la conosce. Se perdi sia lei
          sia la chiave di recupero, le password salvate non si possono recuperare.
        </pp-notice>

        <div>
          <label class="accept">
            <input
              type="checkbox"
              formControlName="accept"
              [attr.aria-invalid]="error('accept') ? 'true' : null"
              [attr.aria-describedby]="error('accept') ? 'accept-error' : null"
            />
            <span>
              Ho almeno 14 anni, accetto i
              <a href="/termini" target="_blank" rel="noopener">termini di servizio</a> e ho letto
              l'<a href="/privacy" target="_blank" rel="noopener">informativa sulla privacy</a>.
            </span>
          </label>
          @if (error('accept'); as message) {
            <p id="accept-error" class="accept-error" role="alert">{{ message }}</p>
          }
        </div>

        <button
          ppButton
          class="submit"
          type="submit"
          [loading]="submitting()"
          [disabled]="submitting()"
        >
          Crea account
        </button>

        @if (formError(); as message) {
          <pp-notice tone="error">{{ message }}</pp-notice>
        }
      </form>

      <p class="switch">Hai già un account? <a routerLink="/login">Accedi</a></p>
    }
  `,
})
export class RegisterPage {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly gate = inject(MasterPasswordGate);
  private readonly builder = inject(NonNullableFormBuilder);

  private readonly authApi = inject(AuthApi);

  protected readonly info = publicInfo();

  protected readonly form = this.builder.group({
    username: ['', [requiredText, Validators.maxLength(50)]],
    email: ['', [requiredText, Validators.email]],
    accept: [false, Validators.requiredTrue],
  });
  protected readonly master = masterPasswordForm(this.builder);

  protected readonly submitting = signal(false);
  protected readonly formError = signal<string | null>(null);
  /** Messaggio del server (409) mostrato sul campo email finché l'utente non lo modifica. */
  protected readonly emailTaken = signal<string | null>(null);
  protected readonly done = signal<Registration | null>(null);
  protected readonly checkEmail = signal(false);
  protected readonly resending = signal(false);
  protected readonly resent = signal(false);

  constructor() {
    this.form.controls.email.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.emailTaken.set(null));
  }

  protected error(name: 'username' | 'email' | 'accept'): string | null {
    return visibleError(this.form.controls[name], MESSAGES[name]);
  }

  protected async submit(): Promise<void> {
    if (this.submitting()) {
      return;
    }
    if (this.form.invalid || this.master.invalid) {
      this.form.markAllAsTouched();
      this.master.markAllAsTouched();
      focusFirstInvalid(this.host.nativeElement, this.injector);
      return;
    }

    const { username, email, accept } = this.form.getRawValue();
    const { password } = this.master.getRawValue();
    this.submitting.set(true);
    this.formError.set(null);
    try {
      if (!(await this.gate.allows(password))) {
        return;
      }
      this.done.set(
        await firstValueFrom(
          this.session.register({
            username: username.trim(),
            email: email.trim(),
            password,
            accettaTermini: accept,
          }),
        ),
      );
      // La password non resta nel modulo.
      this.master.reset();
    } catch (error: unknown) {
      this.onError(error);
    } finally {
      this.submitting.set(false);
    }
  }

  protected enter(registration: Registration): void {
    if (registration.needsEmailCheck) {
      // La chiave di recupero non resta in memoria.
      this.done.set(null);
      this.checkEmail.set(true);
      return;
    }
    if (registration.signedIn) {
      void this.router.navigate(['/vault']);
      return;
    }
    this.session.notice.set('Account creato. Accedi per continuare.');
    void this.router.navigate(['/login']);
  }

  protected async resend(): Promise<void> {
    this.resending.set(true);
    this.resent.set(false);
    this.formError.set(null);
    try {
      await firstValueFrom(this.authApi.resendVerification(this.form.controls.email.value.trim()));
      this.resent.set(true);
    } catch (error: unknown) {
      this.formError.set(errorMessage(error, 'Non è stato possibile rispedire il link.'));
    } finally {
      this.resending.set(false);
    }
  }

  private onError(error: unknown): void {
    if (errorStatus(error) === 409) {
      this.emailTaken.set(errorMessage(error, 'Questa email è già in uso.'));
      this.form.controls.email.markAsTouched();
      focusFirstInvalid(this.host.nativeElement, this.injector);
      return;
    }
    this.formError.set(errorMessage(error, 'Registrazione non riuscita. Riprova.'));
  }
}
