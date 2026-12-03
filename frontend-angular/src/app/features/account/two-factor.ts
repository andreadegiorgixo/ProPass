import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Observable, finalize, defer, from, switchMap } from 'rxjs';

import { errorMessage } from '../../core/api/api-error';
import { SecurityStatusDto, TotpSetupDto } from '../../core/api/models';
import { SecurityApi } from '../../core/api/security-api';
import { SessionService } from '../../core/session/session-service';
import { SecureClipboard } from '../../shared/secure-clipboard';
import { Button } from '../../shared/ui/button';
import { Field, InputDirective } from '../../shared/ui/field';
import { Notice } from '../../shared/ui/notice';
import { PasswordInput } from '../../shared/ui/password-input';
import { ToastService } from '../../shared/ui/toast';
import { qrDataUrl } from './qr';

type Step = 'idle' | 'password' | 'scan' | 'codes' | 'disable';

/** Attiva e spegne la verifica in due passaggi con un'app di autenticazione. */
@Component({
  selector: 'pp-two-factor',
  imports: [ReactiveFormsModule, Button, Field, InputDirective, PasswordInput, Notice],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './account-forms.css',
  styles: `
    .qr {
      width: 12rem;
      height: 12rem;
      padding: var(--space-2);
      background: #ffffff;
      border: 1.5px solid var(--color-border);
      border-radius: var(--radius-row);
    }

    .secret,
    .codes {
      font-family: var(--font-password);
    }

    .secret {
      overflow-wrap: anywhere;
    }

    .codes {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
      gap: var(--space-2);
    }

    .codes li {
      padding: var(--space-2) var(--space-3);
      background: var(--color-surface-muted);
      border-radius: 10px;
    }
  `,
  template: `
    @if (status(); as current) {
      @switch (step()) {
        @case ('idle') {
          @if (current.dueFattori) {
            <p><strong>Attiva.</strong> Codici di riserva rimasti: {{ current.codiciRimasti }}.</p>
            <button
              ppButton
              class="action"
              variant="danger-outline"
              type="button"
              (click)="go('disable')"
            >
              Disattiva
            </button>
          } @else {
            <button ppButton class="action" type="button" (click)="go('password')">Attiva</button>
          }
        }
        @case ('password') {
          <form [formGroup]="form" (ngSubmit)="prepare()" novalidate>
            <pp-field label="Password principale">
              <pp-password-input formControlName="password" autocomplete="current-password" />
            </pp-field>
            <div class="actions">
              <button ppButton type="submit" [loading]="busy()" [disabled]="busy()">
                Continua
              </button>
              <button ppButton variant="ghost" type="button" (click)="go('idle')">Annulla</button>
            </div>
          </form>
        }
        @case ('scan') {
          <form [formGroup]="form" (ngSubmit)="enable()" novalidate>
            <p>Inquadra il codice con l'app di autenticazione.</p>
            @if (qr(); as source) {
              <img class="qr" [src]="source" alt="Codice QR per l'app di autenticazione" />
            }
            <p class="note">
              Non riesci a inquadrarlo? Scrivi questa chiave nell'app:
              <span class="secret">{{ setup()?.segreto }}</span>
            </p>
            <pp-field label="Codice mostrato dall'app">
              <input
                ppInput
                type="text"
                formControlName="code"
                inputmode="numeric"
                autocomplete="one-time-code"
              />
            </pp-field>
            <div class="actions">
              <button ppButton type="submit" [loading]="busy()" [disabled]="busy()">
                Conferma
              </button>
              <button ppButton variant="ghost" type="button" (click)="go('idle')">Annulla</button>
            </div>
          </form>
        }
        @case ('codes') {
          <div class="block">
            <p>
              <strong>Salva ora i codici di riserva:</strong> non li vedrai più. Ognuno vale una
              sola volta, se non hai il telefono.
            </p>
            <ul class="codes">
              @for (code of codes(); track code) {
                <li>{{ code }}</li>
              }
            </ul>
            <div class="actions">
              <button ppButton variant="secondary" type="button" (click)="copyCodes()">
                Copia tutti
              </button>
              <button ppButton type="button" (click)="done()">Li ho salvati</button>
            </div>
          </div>
        }
        @case ('disable') {
          <form [formGroup]="form" (ngSubmit)="disable()" novalidate>
            <pp-field label="Password principale">
              <pp-password-input formControlName="password" autocomplete="current-password" />
            </pp-field>
            <pp-field label="Codice" hint="Dall'app di autenticazione o di riserva.">
              <input
                ppInput
                type="text"
                formControlName="code"
                autocomplete="one-time-code"
                spellcheck="false"
              />
            </pp-field>
            <div class="actions">
              <button
                ppButton
                variant="danger"
                type="submit"
                [loading]="busy()"
                [disabled]="busy()"
              >
                Disattiva
              </button>
              <button ppButton variant="ghost" type="button" (click)="go('idle')">Annulla</button>
            </div>
          </form>
        }
      }
    }

    @if (error(); as message) {
      <pp-notice tone="error">{{ message }}</pp-notice>
    }
  `,
})
export class TwoFactor {
  private readonly api = inject(SecurityApi);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);
  private readonly clipboard = inject(SecureClipboard);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly form = inject(NonNullableFormBuilder).group({ password: [''], code: [''] });
  protected readonly status = signal<SecurityStatusDto | null>(null);
  protected readonly step = signal<Step>('idle');
  protected readonly setup = signal<TotpSetupDto | null>(null);
  protected readonly qr = signal('');
  protected readonly codes = signal<string[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    this.load();
  }

  protected go(step: Step): void {
    this.form.reset();
    this.error.set(null);
    if (step === 'idle') {
      this.setup.set(null);
      this.qr.set('');
    }
    this.step.set(step);
  }

  protected prepare(): void {
    const { password } = this.form.getRawValue();
    if (password === '') {
      this.error.set('Inserisci la password.');
      return;
    }
    this.run(
      this.confirmed(password, (key) => this.api.prepareTotp(key)),
      (setup) => {
        this.go('scan');
        this.setup.set(setup);
        // Se il disegno del QR fallisce resta la chiave da scrivere a mano.
        qrDataUrl(setup.uri).then(
          (source) => this.qr.set(source),
          () => this.qr.set(''),
        );
      },
    );
  }

  protected enable(): void {
    const code = this.form.controls.code.value.trim();
    if (code === '') {
      this.error.set("Inserisci il codice mostrato dall'app.");
      return;
    }
    this.run(this.api.enableTotp(code), ({ codici }) => {
      this.go('idle');
      this.codes.set(codici);
      this.step.set('codes');
      this.load();
    });
  }

  protected disable(): void {
    const { password, code } = this.form.getRawValue();
    if (password === '' || code.trim() === '') {
      this.error.set('Inserisci password e codice.');
      return;
    }
    this.run(
      this.confirmed(password, (key) => this.api.disableTotp(key, code.trim())),
      () => {
        this.go('idle');
        this.toast.success('Verifica in due passaggi disattivata');
        this.load();
      },
    );
  }

  protected copyCodes(): void {
    this.clipboard.copy(this.codes().join('\n'));
  }

  protected done(): void {
    this.codes.set([]);
    this.go('idle');
  }

  /** Il server non riceve la password: solo la chiave di accesso che se ne ricava. */
  private confirmed<T>(password: string, action: (key: string) => Observable<T>): Observable<T> {
    return defer(() => from(this.session.accessKey(password))).pipe(switchMap(action));
  }

  private load(): void {
    this.api
      .status()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (status) => this.status.set(status),
        error: (error: unknown) =>
          this.error.set(errorMessage(error, 'Non riusciamo a leggere lo stato.')),
      });
  }

  private run<T>(action: Observable<T>, then: (value: T) => void): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    action
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: then,
        error: (error: unknown) =>
          this.error.set(errorMessage(error, 'Operazione non riuscita. Riprova.')),
      });
  }
}
