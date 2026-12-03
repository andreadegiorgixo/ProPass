import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Observable } from 'rxjs';

import { PasswordApi } from './password-api';

const DATI = { iv: 'aXY=', ct: 'Y3Q=' };

describe('PasswordApi', () => {
  let api: PasswordApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(PasswordApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it.each([
    ['list', () => api.list(), 'GET', '/api/password', null],
    [
      'create',
      () => api.create({ uid: 'u', dati: DATI }),
      'POST',
      '/api/password',
      { uid: 'u', dati: DATI },
    ],
    [
      'update',
      () => api.update(7, { dati: DATI, versione: 2 }),
      'PUT',
      '/api/password/7',
      { dati: DATI, versione: 2 },
    ],
    [
      'importBatch',
      () => api.importBatch({ nuove: [], aggiornate: [] }),
      'POST',
      '/api/password/importazione',
      { nuove: [], aggiornate: [] },
    ],
    ['remove', () => api.remove(7), 'DELETE', '/api/password/7', null],
    ['trash', () => api.trash(), 'GET', '/api/password/cestino', null],
    ['restore', () => api.restore(7), 'POST', '/api/password/cestino/7/ripristino', null],
    ['destroy', () => api.destroy(7), 'DELETE', '/api/password/cestino/7', null],
    ['emptyTrash', () => api.emptyTrash(), 'DELETE', '/api/password/cestino', null],
  ] as const)('%s', (_name, call, method, url, body) => {
    (call as () => Observable<unknown>)().subscribe();

    const request = http.expectOne(url);
    expect(request.request.method).toBe(method);
    expect(request.request.body).toEqual(body);
    request.flush(null);
  });
});
