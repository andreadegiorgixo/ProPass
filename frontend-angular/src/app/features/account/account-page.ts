import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { errorMessage, errorStatus } from '../../core/api/api-error';
import { avatarImageUrl } from '../../core/api/avatar-api';
import { AccountUpdate } from '../../core/api/models';
import { SessionService } from '../../core/session/session-service';
import { focusFirstInvalid, requiredText, visibleError } from '../../shared/forms/form-helpers';
import { Avatar } from '../../shared/ui/avatar';
import { Button } from '../../shared/ui/button';
import { Field, InputDirective } from '../../shared/ui/field';
import { Icon } from '../../shared/ui/icon';
import { Notice } from '../../shared/ui/notice';
import { PasswordInput } from '../../shared/ui/password-input';
import { ToastService } from '../../shared/ui/toast';
import { AvatarSettings } from './avatar/avatar-settings';
import { ChangePassword } from './change-password';
import { DeleteAccount } from './delete-account';
import { RecoverySettings } from './recovery-settings';
import { Sessions } from './sessions';
import { TwoFactor } from './two-factor';

const PROFILE_MESSAGES = {
  username: { required: 'Inserisci uno username.' },
  email: {
    required: 'Inserisci la tua email.',
    email: 'Inserisci un indirizzo email valido.',
  },
} as const;

@Component({
  selector: 'pp-account-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    DatePipe,
    Button,
    Field,
    InputDirective,
    PasswordInput,
    Notice,
    Icon,
    Avatar,
    AvatarSettings,
    ChangePassword,
    RecoverySettings,
    TwoFactor,
    Sessions,
    DeleteAccount,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './account-page.css',
  template: `
    @if (account(); as current) {
      <div class="hero">
        <div class="pp-wrap">
          <a class="back" routerLink="/vault">
            <pp-icon name="arrow-left" [size]="18" />
            Le tue password
          </a>
          <div class="who">
            <button
              type="button"
              class="photo"
              aria-label="Carica una foto del profilo"
              title="Carica una foto"
              (click)="avatarSettings.chooseFile()"
            >
              <pp-avatar
                [name]="current.username"
                [color]="current.avatarColore"
                [src]="imageUrl()"
              />
              <span class="badge"><pp-icon name="camera" [size]="16" /></span>
            </button>
            <div>
              <h1 class="title">Account</h1>
              <p class="meta">
                {{ current.username }}, creato il {{ current.creazioneAccount | date: 'd MMM y' }}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div class="pp-wrap body">
        <section class="setting" aria-labelledby="avatar-title">
          <div class="intro">
            <h2 id="avatar-title" class="section-title">Immagine del profilo</h2>
            <p class="text">Scegli un colore per la tua iniziale, o carica una foto.</p>
          </div>
          <pp-avatar-settings #avatarSettings class="form" />
        </section>

        <section class="setting" aria-labelledby="profile-title">
          <div class="intro">
            <h2 id="profile-title" class="section-title">Dati personali</h2>
            <p class="text">Username ed email con cui accedi.</p>
          </div>
          <form class="form" [formGroup]="profile" (ngSubmit)="saveProfile()" novalidate>
            <pp-field label="Username" [error]="profileError('username')">
              <input
                ppInput
                type="text"
                formControlName="username"
                autocomplete="nickname"
                autocapitalize="off"
                spellcheck="false"
              />
            </pp-field>

            <pp-field label="Email" [error]="profileError('email') ?? emailTaken()">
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

            @if (changingEmail()) {
              <pp-field
                label="Password attuale"
                hint="Serve per cambiare email."
                [error]="emailPasswordError()"
              >
                <pp-password-input
                  formControlName="currentPassword"
                  autocomplete="current-password"
                />
              </pp-field>
            }

            <button
              ppButton
              class="action"
              type="submit"
              [loading]="savingProfile()"
              [disabled]="!canSaveProfile() || savingProfile()"
            >
              Salva modifiche
            </button>

            @if (profileFormError(); as message) {
              <pp-notice tone="error">{{ message }}</pp-notice>
            }
          </form>
        </section>

        <section class="setting" aria-labelledby="password-title">
          <div class="intro">
            <h2 id="password-title" class="section-title">Password principale</h2>
            <p class="text">Quella che apre ProPass. Non la conosce nessuno, nemmeno il server.</p>
          </div>
          <pp-change-password class="form" (changed)="sessions.reload()" />
        </section>

        <section class="setting" aria-labelledby="recovery-title">
          <div class="intro">
            <h2 id="recovery-title" class="section-title">Chiave di recupero</h2>
            <p class="text">L'unico modo per rientrare se dimentichi la password principale.</p>
          </div>
          <pp-recovery-settings class="form" />
        </section>

        <section class="setting" aria-labelledby="two-factor-title">
          <div class="intro">
            <h2 id="two-factor-title" class="section-title">Verifica in due passaggi</h2>
            <p class="text">Oltre alla password, per entrare serve un codice dal tuo telefono.</p>
          </div>
          <pp-two-factor class="form" />
        </section>

        <section class="setting" aria-labelledby="session-title">
          <div class="intro">
            <h2 id="session-title" class="section-title">Dispositivi collegati</h2>
            <p class="text">Dove il tuo account è aperto in questo momento.</p>
          </div>
          <div class="form">
            <pp-sessions #sessions />
            <button ppButton class="action" variant="secondary" type="button" (click)="logout()">
              Esci
            </button>
          </div>
        </section>

        <section class="setting" aria-labelledby="delete-title">
          <div class="intro">
            <h2 id="delete-title" class="section-title section-title--danger">Elimina account</h2>
            <p class="text">
              Elimina il tuo account e tutte le password salvate. L'operazione non si può annullare.
            </p>
          </div>
          <pp-delete-account class="form" />
        </section>
      </div>
    }
  `,
})
export class AccountPage {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly account = this.session.account;
  protected readonly imageUrl = computed(() => avatarImageUrl(this.session.account()));

  // ---- Dati personali ----

  protected readonly profile = this.fb.group({
    username: [this.session.account()?.username ?? '', requiredText],
    email: [this.session.account()?.email ?? '', [requiredText, Validators.email]],
    currentPassword: [''],
  });

  private readonly profileValues = toSignal(this.profile.valueChanges, {
    initialValue: this.profile.getRawValue(),
  });

  /** Solo i campi diversi da quelli salvati: è ciò che si invia a PUT /account/me. */
  private readonly profileChanges = computed<AccountUpdate>(() => {
    const saved = this.session.account();
    const values = this.profileValues();
    const changes: AccountUpdate = {};
    if (!saved) {
      return changes;
    }

    const username = (values.username ?? '').trim();
    const email = (values.email ?? '').trim();
    if (username !== '' && username !== saved.username) {
      changes.username = username;
    }
    if (email !== '' && email !== saved.email) {
      changes.email = email;
    }
    return changes;
  });

  protected readonly canSaveProfile = computed(() => Object.keys(this.profileChanges()).length > 0);
  protected readonly changingEmail = computed(() => this.profileChanges().email !== undefined);
  protected readonly emailPasswordError = signal<string | null>(null);
  protected readonly savingProfile = signal(false);
  protected readonly profileFormError = signal<string | null>(null);
  protected readonly emailTaken = signal<string | null>(null);

  constructor() {
    this.profile.controls.email.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.emailTaken.set(null));
    this.profile.controls.currentPassword.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.emailPasswordError.set(null));
  }

  protected profileError(name: 'username' | 'email'): string | null {
    return visibleError(this.profile.controls[name], PROFILE_MESSAGES[name]);
  }

  protected saveProfile(): void {
    if (this.savingProfile()) {
      return;
    }
    if (this.profile.invalid) {
      this.profile.markAllAsTouched();
      focusFirstInvalid(this.host.nativeElement, this.injector);
      return;
    }

    const changes = { ...this.profileChanges() };
    if (Object.keys(changes).length === 0) {
      return;
    }
    if (changes.email !== undefined) {
      changes.passwordAttuale = this.profile.controls.currentPassword.value;
      if (changes.passwordAttuale === '') {
        this.emailPasswordError.set('Inserisci la password attuale.');
        return;
      }
    }

    this.savingProfile.set(true);
    this.profileFormError.set(null);
    this.emailTaken.set(null);

    this.session
      .updateAccount(changes)
      .pipe(finalize(() => this.savingProfile.set(false)))
      .subscribe({
        next: (account) => {
          this.profile.reset({
            username: account.username,
            email: account.email,
            currentPassword: '',
          });
          this.toast.success('Account aggiornato');
        },
        error: (error: unknown) => {
          if (errorStatus(error) === 403 && changes.email !== undefined) {
            this.emailPasswordError.set(errorMessage(error, 'La password non è corretta.'));
          } else if (errorStatus(error) === 409) {
            this.emailTaken.set(errorMessage(error, 'Questa email è già in uso.'));
            this.profile.controls.email.markAsTouched();
            focusFirstInvalid(this.host.nativeElement, this.injector);
          } else {
            this.profileFormError.set(
              errorMessage(error, 'Non è stato possibile salvare le modifiche.'),
            );
          }
        },
      });
  }

  protected logout(): void {
    this.session.logout().subscribe({
      next: () => void this.router.navigate(['/login']),
      error: () => this.toast.error('Non è stato possibile uscire. Riprova.'),
    });
  }
}
