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
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { errorMessage, errorStatus } from '../../core/api/api-error';
import { AuthApi } from '../../core/api/auth-api';
import { ConversionApi } from '../../core/api/conversion-api';
import { Bytes } from '../../core/crypto/bytes';
import { importAesKey } from '../../core/crypto/crypto';
import { Credentials, KeyService, Recovery } from '../../core/crypto/key-service';
import { SessionService } from '../../core/session/session-service';
import { focusFirstInvalid, visibleError } from '../../shared/forms/form-helpers';
import { Button } from '../../shared/ui/button';
import { Field } from '../../shared/ui/field';
import { Notice } from '../../shared/ui/notice';
import { PasswordInput } from '../../shared/ui/password-input';
import { ToastService } from '../../shared/ui/toast';
import { MasterFields } from '../auth/master-fields';
import { MasterPasswordGate, masterPasswordForm } from '../auth/master-password';
import { RecoveryKey } from '../auth/recovery-key';
import { sealEverything } from './convert-data';

interface Prepared {
  currentPassword: string;
  vaultKey: Bytes;
  credentials: Credentials;
  recovery: Recovery;
}

/**
 * Passaggio, una volta sola, di un account esistente alla cifratura nel browser. Finché non si
 * conferma l'ultimo passo, sul server non cambia nulla.
 */
@Component({
  selector: 'pp-conversion-page',
  imports: [ReactiveFormsModule, Button, Field, Notice, PasswordInput, MasterFields, RecoveryKey],
  providers: [MasterPasswordGate],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../auth/auth-form.css',
  styles: `
    .leave {
      margin-top: var(--space-4);
      width: 100%;
    }
  `,
  template: `
    @if (prepared(); as ready) {
      <h1 class="title">La tua chiave di recupero</h1>
      <pp-recovery-key
        class="form"
        [key]="ready.recovery.display"
        [email]="session.account()?.email ?? ''"
        action="Cifra il vault adesso"
        [busy]="busy()"
        (confirmed)="convert()"
      />
      @if (error(); as message) {
        <pp-notice class="notice" tone="error">{{ message }}</pp-notice>
      }
      <button
        ppButton
        class="leave"
        variant="ghost"
        type="button"
        [disabled]="busy()"
        (click)="back()"
      >
        Indietro
      </button>
    } @else {
      <h1 class="title">Cifra il tuo vault</h1>
      <p class="notice">
        Da ora le tue password si cifrano e si aprono solo in questo browser: il server conserva
        blocchi che non sa leggere. La conversione si fa una volta sola.
      </p>
      <pp-notice class="notice">
        Prima di continuare fai una copia del database. La conversione non si può annullare, e dopo,
        senza password principale e chiave di recupero, i dati non si recuperano.
      </pp-notice>

      <form class="form" (submit)="prepare($event)" novalidate>
        <pp-field label="Password attuale" [error]="currentError()">
          <pp-password-input [formControl]="current" autocomplete="current-password" />
        </pp-field>
        <pp-master-fields [form]="master" label="Password principale nuova" />
        <button ppButton class="submit" type="submit" [loading]="busy()" [disabled]="busy()">
          Continua
        </button>
        @if (error(); as message) {
          <pp-notice tone="error">{{ message }}</pp-notice>
        }
      </form>

      <button ppButton class="leave" variant="ghost" type="button" (click)="logout()">Esci</button>
    }
  `,
})
export class ConversionPage {
  protected readonly session = inject(SessionService);
  private readonly authApi = inject(AuthApi);
  private readonly api = inject(ConversionApi);
  private readonly keys = inject(KeyService);
  private readonly gate = inject(MasterPasswordGate);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly builder = inject(NonNullableFormBuilder);

  protected readonly current = this.builder.control('', Validators.required);
  protected readonly master = masterPasswordForm(this.builder);
  protected readonly prepared = signal<Prepared | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly wrongPassword = signal<string | null>(null);

  constructor() {
    this.current.valueChanges.subscribe(() => this.wrongPassword.set(null));
    inject(DestroyRef).onDestroy(() => this.prepared()?.vaultKey.fill(0));
  }

  protected currentError(): string | null {
    return (
      this.wrongPassword() ??
      visibleError(this.current, { required: 'Inserisci la password con cui sei entrato.' })
    );
  }

  /** Primo passo: controlla le password e crea le chiavi. Sul server non scrive nulla. */
  protected async prepare(event: Event): Promise<void> {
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
    const currentPassword = this.current.value;
    const { password } = this.master.getRawValue();
    this.busy.set(true);
    this.error.set(null);
    try {
      // Il server controlla la password attuale: meglio saperlo prima di mostrare la chiave.
      await firstValueFrom(this.authApi.unlock(currentPassword));
      if (!(await this.gate.allows(password))) {
        return;
      }
      const vaultKey = this.keys.newVaultKey();
      this.prepared.set({
        currentPassword,
        vaultKey,
        credentials: await this.keys.createCredentials(password, vaultKey),
        recovery: await this.keys.createRecovery(vaultKey),
      });
    } catch (error: unknown) {
      if (errorStatus(error) === 403) {
        this.wrongPassword.set(errorMessage(error, 'Password non corretta.'));
        this.current.markAsTouched();
        focusFirstInvalid(this.host.nativeElement, this.injector);
      } else {
        this.error.set(errorMessage(error, 'Non è stato possibile preparare la conversione.'));
      }
    } finally {
      this.busy.set(false);
    }
  }

  /** Secondo passo: scarica i dati, li cifra qui e li rimanda tutti insieme. */
  protected async convert(): Promise<void> {
    const ready = this.prepared();
    if (this.busy() || !ready) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      const data = await firstValueFrom(this.api.read());
      const sealed = await sealEverything(data, await importAesKey(ready.vaultKey));
      await firstValueFrom(
        this.api.convert({
          passwordAttuale: ready.currentPassword,
          ...ready.credentials,
          chiaveRecupero: ready.recovery.chiaveRecupero,
          chiaveVaultRecupero: ready.recovery.chiaveVaultRecupero,
          ...sealed,
        }),
      );
      await this.session.converted(ready.vaultKey);
      this.toast.success('Il tuo vault ora è cifrato nel browser');
      await this.router.navigate(['/vault']);
    } catch (error: unknown) {
      this.error.set(
        errorMessage(error, 'Conversione non riuscita: sul server non è cambiato nulla. Riprova.'),
      );
    } finally {
      this.busy.set(false);
    }
  }

  protected back(): void {
    this.prepared()?.vaultKey.fill(0);
    this.prepared.set(null);
    this.error.set(null);
  }

  protected logout(): void {
    this.session.logout().subscribe({
      next: () => void this.router.navigate(['/login']),
      error: () => this.error.set('Non è stato possibile uscire. Riprova.'),
    });
  }
}
