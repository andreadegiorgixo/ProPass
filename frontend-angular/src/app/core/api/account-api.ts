import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE, silentUnauthorized } from './api.config';
import {
  AccountDto,
  AccountUpdate,
  CredentialsInput,
  DeleteAccountInput,
  RecoveryInput,
  RegisterInput,
  RegistrationDto,
} from './models';

@Injectable({ providedIn: 'root' })
export class AccountApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE}/account`;

  /** Registrazione. Il backend non apre la sessione: serve poi il login. */
  register(input: RegisterInput): Observable<RegistrationDto> {
    return this.http.post<RegistrationDto>(this.url, input);
  }

  /** Il nuovo indirizzo vale solo dopo questo passaggio, fatto dal proprietario. */
  confirmEmail(token: string): Observable<AccountDto> {
    return this.http.post<AccountDto>(`${this.url}/me/email/conferma`, { token });
  }

  /** L'account della sessione. Un 401 qui è la risposta normale per chi non ha fatto l'accesso. */
  me(): Observable<AccountDto> {
    return this.http.get<AccountDto>(`${this.url}/me`, { context: silentUnauthorized() });
  }

  update(changes: AccountUpdate): Observable<AccountDto> {
    return this.http.put<AccountDto>(`${this.url}/me`, changes);
  }

  /** Nuova password principale: la chiave del vault viene solo riavvolta. */
  changeCredentials(input: CredentialsInput): Observable<void> {
    return this.http.put<void>(`${this.url}/me/credenziali`, input);
  }

  changeRecovery(input: RecoveryInput): Observable<void> {
    return this.http.put<void>(`${this.url}/me/recupero`, input);
  }

  /** Il file lo prepara il browser: il server ricontrolla chi è e annota l'esportazione. */
  confirmExport(password: string): Observable<void> {
    return this.http.post<void>(`${this.url}/me/esportazione`, { password });
  }

  remove(input: DeleteAccountInput): Observable<void> {
    return this.http.delete<void>(`${this.url}/me`, { body: input });
  }
}
