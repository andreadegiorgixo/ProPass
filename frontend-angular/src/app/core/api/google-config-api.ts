import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE } from './api.config';

export interface GoogleConfigDto {
  clientId: string | null;
}

@Injectable({ providedIn: 'root' })
export class GoogleConfigApi {
  private readonly http = inject(HttpClient);

  read(): Observable<GoogleConfigDto> {
    return this.http.get<GoogleConfigDto>(`${API_BASE}/password/google`);
  }
}
