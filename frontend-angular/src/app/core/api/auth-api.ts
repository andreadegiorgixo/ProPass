import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE, silentUnauthorized } from './api.config';
import { AccountDto, CompleteRecoveryInput, KeyParamsDto, LoginInput, VaultKeyDto } from './models';
import type { Sealed } from '../crypto/crypto';

@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly http = inject(HttpClient);

  /** Sale e parametri con cui ricavare le chiavi, prima di accedere. */
  prelogin(email: string): Observable<KeyParamsDto> {
    return this.http.post<KeyParamsDto>(
      `${API_BASE}/auth/prelogin`,
      { email },
      { context: silentUnauthorized() },
    );
  }

  /** Rispedisce il link di conferma. La risposta non dice se l'indirizzo esiste. */
  resendVerification(email: string): Observable<void> {
    return this.http.post<void>(
      `${API_BASE}/auth/verifica/reinvia`,
      { email },
      { context: silentUnauthorized() },
    );
  }

  /** La chiave del vault avvolta. Si può leggere anche a sessione bloccata. */
  vaultKey(): Observable<VaultKeyDto> {
    return this.http.get<VaultKeyDto>(`${API_BASE}/auth/chiave`);
  }

  startRecovery(
    email: string,
    chiaveRecupero: string,
  ): Observable<{ chiaveVaultRecupero: Sealed }> {
    return this.http.post<{ chiaveVaultRecupero: Sealed }>(
      `${API_BASE}/auth/recupero/inizia`,
      { email, chiaveRecupero },
      { context: silentUnauthorized() },
    );
  }

  completeRecovery(input: CompleteRecoveryInput): Observable<AccountDto> {
    return this.http.post<AccountDto>(`${API_BASE}/auth/recupero/completa`, input, {
      context: silentUnauthorized(),
    });
  }

  login(input: LoginInput): Observable<AccountDto> {
    return this.http.post<AccountDto>(`${API_BASE}/auth/login`, input, {
      context: silentUnauthorized(),
    });
  }

  /** Il server smette di rispondere sul vault finché non si ridà la password. */
  lock(): Observable<void> {
    return this.http.post<void>(`${API_BASE}/auth/blocca`, null, { context: silentUnauthorized() });
  }

  unlock(password: string): Observable<void> {
    return this.http.post<void>(`${API_BASE}/auth/sblocca`, { password });
  }

  logout(): Observable<void> {
    return this.http.post<void>(`${API_BASE}/auth/logout`, null, { context: silentUnauthorized() });
  }
}
