import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE } from './api.config';
import { AccountDto } from './models';

const URL = `${API_BASE}/account/me/avatar`;

/** Indirizzo della foto per un `<img>`, o null se non c'è. La versione aggira la cache. */
export function avatarImageUrl(account: AccountDto | null): string | null {
  return account?.avatarVersione ? `${URL}/immagine?v=${account.avatarVersione}` : null;
}

/** Ogni modifica restituisce l'account aggiornato. */
@Injectable({ providedIn: 'root' })
export class AvatarApi {
  private readonly http = inject(HttpClient);

  setColor(color: string): Observable<AccountDto> {
    return this.http.put<AccountDto>(`${URL}/colore`, { colore: color });
  }

  upload(image: Blob): Observable<AccountDto> {
    const body = new FormData();
    body.append('file', image, 'avatar.png');
    return this.http.put<AccountDto>(`${URL}/immagine`, body);
  }

  removeImage(): Observable<AccountDto> {
    return this.http.delete<AccountDto>(`${URL}/immagine`);
  }
}
