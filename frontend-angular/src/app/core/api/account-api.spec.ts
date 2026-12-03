import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ACCOUNT } from '../../testing/fixtures';
import { AccountApi } from './account-api';
import { SILENT_UNAUTHORIZED } from './api.config';
import { AuthApi } from './auth-api';

describe('AccountApi', () => {
  let api: AccountApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(AccountApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('register: POST /api/account', () => {
    const sealed = { iv: 'aXY=', ct: 'Y3Q=' };
    const input = {
      username: 'mario',
      email: 'mario@example.com',
      password: 'chiave-di-accesso',
      sale: 'c2FsZQ==',
      kdf: { memoria: 65536, iterazioni: 3, parallelismo: 1 },
      chiaveVault: sealed,
      chiaveRecupero: 'chiave-di-recupero',
      chiaveVaultRecupero: sealed,
      accettaTermini: true,
    };
    api.register(input).subscribe();

    const request = http.expectOne('/api/account');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(input);
    request.flush({ daVerificare: false });
  });

  it('me: GET /api/account/me, con il 401 segnato come atteso', () => {
    api.me().subscribe();

    const request = http.expectOne('/api/account/me');
    expect(request.request.method).toBe('GET');
    expect(request.request.context.get(SILENT_UNAUTHORIZED)).toBe(true);
    request.flush(ACCOUNT);
  });

  it('update: PUT /api/account/me con solo i campi passati', () => {
    api.update({ username: 'nuovo' }).subscribe();

    const request = http.expectOne('/api/account/me');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ username: 'nuovo' });
    expect(request.request.context.get(SILENT_UNAUTHORIZED)).toBe(false);
    request.flush(ACCOUNT);
  });

  it('confirmExport: POST /api/account/me/esportazione', () => {
    api.confirmExport('chiave-di-accesso').subscribe();

    const request = http.expectOne('/api/account/me/esportazione');
    expect(request.request.body).toEqual({ password: 'chiave-di-accesso' });
    request.flush(null);
  });

  it('remove: DELETE /api/account/me con password e conferma', () => {
    const input = { password: 'una-password-1', conferma: 'ELIMINA' };
    api.remove(input).subscribe();

    const request = http.expectOne('/api/account/me');
    expect(request.request.method).toBe('DELETE');
    expect(request.request.body).toEqual(input);
    request.flush(null);
  });
});

describe('AuthApi', () => {
  let api: AuthApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(AuthApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('login: POST /api/auth/login con email e password', () => {
    api.login({ email: 'mario@example.com', password: 'una-password-1' }).subscribe();

    const request = http.expectOne('/api/auth/login');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      email: 'mario@example.com',
      password: 'una-password-1',
    });
    expect(request.request.context.get(SILENT_UNAUTHORIZED)).toBe(true);
    request.flush(ACCOUNT);
  });

  it('logout: POST /api/auth/logout', () => {
    api.logout().subscribe();

    const request = http.expectOne('/api/auth/logout');
    expect(request.request.method).toBe('POST');
    request.flush(null);
  });
});
