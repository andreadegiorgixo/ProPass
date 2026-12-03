import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE } from './api.config';
import { BatchImportInput, EntryUpdateInput, NewEntryInput, VoceDto } from './models';

/** Le voci del vault, sempre e solo cifrate: cercare e ordinare tocca al browser. */
@Injectable({ providedIn: 'root' })
export class PasswordApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE}/password`;

  list(): Observable<VoceDto[]> {
    return this.http.get<VoceDto[]>(this.url);
  }

  create(input: NewEntryInput): Observable<VoceDto> {
    return this.http.post<VoceDto>(this.url, input);
  }

  update(id: number, input: EntryUpdateInput): Observable<VoceDto> {
    return this.http.put<VoceDto>(`${this.url}/${id}`, input);
  }

  /** Voci nuove e aggiornate insieme: o entrano tutte o nessuna. */
  importBatch(input: BatchImportInput): Observable<VoceDto[]> {
    return this.http.post<VoceDto[]>(`${this.url}/importazione`, input);
  }

  /** Sposta la password nel cestino. */
  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }

  trash(): Observable<VoceDto[]> {
    return this.http.get<VoceDto[]>(`${this.url}/cestino`);
  }

  restore(id: number): Observable<VoceDto> {
    return this.http.post<VoceDto>(`${this.url}/cestino/${id}/ripristino`, null);
  }

  destroy(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/cestino/${id}`);
  }

  emptyTrash(): Observable<void> {
    return this.http.delete<void>(`${this.url}/cestino`);
  }
}
