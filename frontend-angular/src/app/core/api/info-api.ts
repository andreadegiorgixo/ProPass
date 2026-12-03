import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Observable, catchError, of } from 'rxjs';

import { API_BASE, silentUnauthorized } from './api.config';
import { InfoDto } from './models';

@Injectable({ providedIn: 'root' })
export class InfoApi {
  private readonly http = inject(HttpClient);

  get(): Observable<InfoDto> {
    return this.http.get<InfoDto>(`${API_BASE}/info`, { context: silentUnauthorized() });
  }
}

/** Le informazioni pubbliche come signal: undefined mentre arrivano, null se il server non risponde. */
export function publicInfo() {
  return toSignal(
    inject(InfoApi)
      .get()
      .pipe(catchError(() => of(null))),
  );
}
