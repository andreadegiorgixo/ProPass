import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  inject,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { errorMessage, needsSecondFactor } from '../../core/api/api-error';
import { RecoveryContext, SessionService } from '../../core/session/session-service';
import { focusFirstInvalid, requiredText, visibleError } from '../../shared/forms/form-helpers';
import { Button } from '../../shared/ui/button';
import { Field, InputDirective } from '../../shared/ui/field';
import { Notice } from '../../shared/ui/notice';
import { MasterFields } from './master-fields';
import { MasterPasswordGate, masterPasswordForm } from './master-password';
import { RecoveryKey } from './recovery-key';

/** Password principale dimenticata: con la chiave di recupero se ne imposta una nuova. */
@Component({
  selector: 'pp-recovery-page',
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
    @if (newKey(); as key) {
      <h1 class="title">La tua nuova chiave di recupero</h1>
      <pp-notice class="notice" tone="info">
        La password è cambiata. La chiave di recupero usata adesso non vale più.
      </pp-notice>
      <pp-recovery-key
        class="form"
        [key]="key"
        [email]="verify.controls.email.value.trim()"
        action="Entra in YouPass"
        (confirmed)="enter()"
      />
    } @else if (context()) {
      <h1 class="title">Scegli una password nuova</h1>
      <form class="form" (submit)="complete($event)" novalidate>
        <pp-master-fields [form]="master" label="Nuova password principale" />
        @if (needsCode()) {
          <pp-field
            label="Codice di verifica"
            hint="Le 6 cifre dell'app di autenticazione, oppure un codice di riserva."
          >
            <input
              ppInput
              class="code"
              type="text"
              autocomplete="one-time-code"
              autocapitalize="characters"
              spellcheck="false"
              [formControl]="code"
            />
          </pp-field>
        }
        <button ppButton class="submit" type="submit" [loading]="busy()" [disabled]="busy()">
          Reimposta la password
        </button>
        @if (error(); as message) {
          <pp-notice tone="error">{{ message }}</pp-notice>
        }
      </form>
    } @else {
      <h1 class="title">Recupera l'accesso</h1>
      <form class="form" [formGroup]="verify" (ngSubmit)="start()" novalidate>
        <pp-field label="Email" [error]="verifyError('email')">
          <input
            ppInput
            type="email"
            formControlName="email"
            autocomplete="username"
            inputmode="email"
            autocapitalize="off"
            spellcheck="false"
          />
        </pp-field>
        <pp-field
          label="Chiave di recupero"
          hint="I 13 gruppi che hai salvato alla registrazione. Spazi e trattini non contano."
          [error]="verifyError('key')"
        >
          <textarea
            ppInput
            class="key-input"
            rows="3"
            formControlName="key"
            autocomplete="off"
            autocapitalize="characters"
            spellcheck="false"
          ></textarea>
        </pp-field>
        <button ppButton class="submit" type="submit" [loading]="busy()" [disabled]="busy()">
          Continua
        </button>
        @if (error(); as message) {
          <pp-notice tone="error">{{ message }}</pp-notice>
        }
      </form>
      <p class="switch">
        Senza password né chiave di recupero i dati non si possono recuperare.
        <a routerLink="/login">Torna all'accesso</a>
      </p>
    }
  `,
  styles: `
    .key-input {
      font-family: var(--font-password);
      resize: vertical;
    }
  `,
})
export class RecoveryPage {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly gate = inject(MasterPasswordGate);
  private readonly builder = inject(NonNullableFormBuilder);

  protected readonly verify = this.builder.group({
    email: ['', [requiredText, Validators.email]],
    key: ['', requiredText],
  });
  protected readonly master = masterPasswordForm(this.builder);
  protected readonly code = this.builder.control('');

  protected readonly context = signal<RecoveryContext | null>(null);
  protected readonly newKey = signal<string | null>(null);
  protected readonly needsCode = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.context()?.vaultKey.fill(0));
  }

  protected verifyError(name: 'email' | 'key'): string | null {
    return visibleError(this.verify.controls[name], {
      required: name === 'email' ? 'Inserisci la tua email.' : 'Inserisci la chiave di recupero.',
      email: 'Inserisci un indirizzo email valido.',
    });
  }

  protected async start(): Promise<void> {
    if (this.busy()) {
      return;
    }
    if (this.verify.invalid) {
      this.verify.markAllAsTouched();
      focusFirstInvalid(this.host.nativeElement, this.injector);
      return;
    }
    const { email, key } = this.verify.getRawValue();
    await this.run('Non riusciamo a verificare la chiave. Riprova.', async () => {
      this.context.set(await firstValueFrom(this.session.startRecovery(email.trim(), key)));
      this.verify.controls.key.reset();
    });
  }

  protected async complete(event: Event): Promise<void> {
    event.preventDefault();
    const context = this.context();
    if (this.busy() || !context) {
      return;
    }
    if (this.master.invalid) {
      this.master.markAllAsTouched();
      focusFirstInvalid(this.host.nativeElement, this.injector);
      return;
    }
    const { password } = this.master.getRawValue();
    const code = this.code.value.trim();
    await this.run('Non riusciamo a reimpostare la password. Riprova.', async () => {
      if (!(await this.gate.allows(password))) {
        return;
      }
      try {
        this.newKey.set(
          await firstValueFrom(this.session.completeRecovery(context, password, code || undefined)),
        );
        this.master.reset();
      } catch (error: unknown) {
        if (needsSecondFactor(error)) {
          this.needsCode.set(true);
          // Alla prima richiesta basta mostrare il campo.
          if (code === '') {
            return;
          }
        }
        throw error;
      }
    });
  }

  protected enter(): void {
    void this.router.navigate(['/vault']);
  }

  private async run(fallback: string, action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
    } catch (error: unknown) {
      this.error.set(errorMessage(error, fallback));
    } finally {
      this.busy.set(false);
    }
  }
}
