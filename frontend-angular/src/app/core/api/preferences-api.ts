import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import type { Sealed } from '../crypto/crypto';
import { API_BASE } from './api.config';

export type PreferenceKind = 'impostazioni' | 'regole' | 'violazioni';
export type SealedPreferences = Partial<Record<PreferenceKind, Sealed>>;

@Injectable({ providedIn: 'root' })
export class PreferencesApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE}/account/me/preferenze`;

  read(): Observable<SealedPreferences> {
    return this.http.get<SealedPreferences>(this.url);
  }

  write(kind: PreferenceKind, value: Sealed): Observable<void> {
    return this.http.put<void>(`${this.url}/${kind}`, value);
  }
}
