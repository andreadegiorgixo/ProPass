import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE } from './api.config';
import { ConversionInput, PlainDataDto } from './models';

/** Il passaggio, una volta sola, di un account esistente alla cifratura nel browser. */
@Injectable({ providedIn: 'root' })
export class ConversionApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE}/conversione`;

  read(): Observable<PlainDataDto> {
    return this.http.get<PlainDataDto>(this.url);
  }

  convert(input: ConversionInput): Observable<void> {
    return this.http.post<void>(this.url, input);
  }
}
