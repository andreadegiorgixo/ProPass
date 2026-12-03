import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';

import { errorMessage } from '../../core/api/api-error';
import { avatarImageUrl } from '../../core/api/avatar-api';
import { SessionService } from '../../core/session/session-service';
import { focusFirstInvalid } from '../../shared/forms/form-helpers';
import { Avatar } from '../../shared/ui/avatar';
import { Button } from '../../shared/ui/button';
import { Field } from '../../shared/ui/field';
import { Notice } from '../../shared/ui/notice';
import { PasswordInput } from '../../shared/ui/password-input';

@Component({
  selector: 'pp-lock-page',
  imports: [ReactiveFormsModule, Avatar, Button, Field, Notice, PasswordInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../auth/auth-form.css',
  styles: `
    .who {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      margin-top: var(--space-5);
      font-weight: var(--weight-medium);
      overflow-wrap: anywhere;
    }

    .leave {
      margin-top: var(--space-4);
      width: 100%;
    }
  `,
  template: `
    <h1 class="title">YouPass è bloccato</h1>

    @if (session.account(); as account) {
      <div class="who">
        <pp-avatar [name]="account.username" [color]="account.avatarColore" [src]="imageUrl()" />
        <span>{{ account.username }}</span>
      </div>
    }

    <form class="form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <pp-field label="Password principale" [error]="error()">
        <pp-password-input formControlName="password" autocomplete="current-password" />
      </pp-field>
      <button ppButton class="submit" type="submit" [loading]="busy()" [disabled]="busy()">
        Sblocca
      </button>
      @if (formError(); as message) {
        <pp-notice tone="error">{{ message }}</pp-notice>
      }
    </form>

    <button ppButton class="leave" variant="ghost" type="button" (click)="logout()">Esci</button>
    <p class="switch">Password dimenticata? Esci e usa la chiave di recupero.</p>
  `,
})
export class LockPage {
  protected readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly imageUrl = computed(() => avatarImageUrl(this.session.account()));
  protected readonly form = inject(NonNullableFormBuilder).group({ password: [''] });
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);

  protected submit(): void {
    const { password } = this.form.getRawValue();
    if (this.busy()) {
      return;
    }
    this.formError.set(null);
    if (password === '') {
      this.error.set('Inserisci la password.');
      focusFirstInvalid(this.host.nativeElement, this.injector);
      return;
    }
    this.error.set(null);
    this.busy.set(true);
    this.session
      .unlock(password)
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: () => void this.router.navigate(['/vault']),
        error: (error: unknown) =>
          this.formError.set(errorMessage(error, 'Sblocco non riuscito. Riprova.')),
      });
  }

  protected logout(): void {
    this.session.logout().subscribe({
      next: () => void this.router.navigate(['/login']),
      error: () => this.formError.set('Non è stato possibile uscire. Riprova.'),
    });
  }
}
