import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE } from './api.config';
import { ActivityDto, BackupCodesDto, SecurityStatusDto, SessionDto, TotpSetupDto } from './models';

/** Verifica in due passaggi, sessioni aperte e registro attività. */
@Injectable({ providedIn: 'root' })
export class SecurityApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE}/account/me`;

  status(): Observable<SecurityStatusDto> {
    return this.http.get<SecurityStatusDto>(`${this.url}/sicurezza`);
  }

  prepareTotp(password: string): Observable<TotpSetupDto> {
    return this.http.post<TotpSetupDto>(`${this.url}/2fa/prepara`, { password });
  }

  enableTotp(codice: string): Observable<BackupCodesDto> {
    return this.http.post<BackupCodesDto>(`${this.url}/2fa/attiva`, { codice });
  }

  disableTotp(password: string, codice: string): Observable<void> {
    return this.http.post<void>(`${this.url}/2fa/disattiva`, { password, codice });
  }

  sessions(): Observable<SessionDto[]> {
    return this.http.get<SessionDto[]>(`${this.url}/sessioni`);
  }

  closeSession(id: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/sessioni/${encodeURIComponent(id)}`);
  }

  closeOtherSessions(): Observable<void> {
    return this.http.delete<void>(`${this.url}/sessioni`);
  }

  activity(): Observable<ActivityDto[]> {
    return this.http.get<ActivityDto[]>(`${this.url}/attivita`);
  }
}
