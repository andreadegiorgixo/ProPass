import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { errorMessage } from '../../core/api/api-error';
import { SessionService } from '../../core/session/session-service';
import { Button } from '../../shared/ui/button';
import { Notice } from '../../shared/ui/notice';

/**
 * Arrivo dal link spedito al nuovo indirizzo (/conferma-email#t=...). Serve la sessione del
 * proprietario: il link da solo non cambia nulla.
 */
@Component({
  selector: 'pp-confirm-email-page',
  imports: [RouterLink, Button, Notice],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './auth-form.css',
  template: `
    <h1 class="title">Nuovo indirizzo email</h1>

    <div class="form">
      @if (done(); as email) {
        <pp-notice>Fatto: da ora accedi con {{ email }}.</pp-notice>
        <a ppButton class="submit" routerLink="/vault">Vai alle tue password</a>
      } @else if (!token) {
        <pp-notice tone="error">Il link è incompleto: aprilo di nuovo dall'email.</pp-notice>
      } @else if (!session.isAuthenticated()) {
        <p>Prima accedi con il tuo indirizzo attuale, poi riapri il link dall'email.</p>
        <a ppButton class="submit" routerLink="/login">Accedi</a>
      } @else {
        <p>
          Stai per cambiare l'email dell'account
          <strong>{{ session.account()?.email }}</strong
          >. Le altre sessioni aperte verranno chiuse.
        </p>
        <button ppButton class="submit" type="button" [loading]="busy()" (click)="confirm()">
          Conferma il nuovo indirizzo
        </button>
      }
      @if (error(); as message) {
        <pp-notice tone="error">{{ message }}</pp-notice>
      }
    </div>
  `,
})
export class ConfirmEmailPage {
  protected readonly session = inject(SessionService);
  protected readonly router = inject(Router);

  protected readonly token = new URLSearchParams(
    inject(ActivatedRoute).snapshot.fragment ?? '',
  ).get('t');
  protected readonly busy = signal(false);
  protected readonly done = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  constructor() {
    if (this.token) {
      inject(Location).replaceState('/conferma-email');
    }
  }

  protected confirm(): void {
    if (!this.token || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.session
      .confirmEmail(this.token)
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (account) => this.done.set(account.email),
        error: (error: unknown) =>
          this.error.set(errorMessage(error, 'Non è stato possibile confermare l’indirizzo.')),
      });
  }
}
