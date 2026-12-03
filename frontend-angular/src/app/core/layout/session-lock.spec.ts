import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { openKeyring } from '../../testing/crypto';
import { ACCOUNT } from '../../testing/fixtures';
import { VaultKeyring } from '../crypto/vault-keyring';
import { sessionExpiredInterceptor } from '../http/session-expired.interceptor';
import { PreferencesService } from '../preferences/preferences-service';
import { DEFAULT_SETTINGS } from '../preferences/settings';
import { SessionService } from '../session/session-service';
import { SessionLock } from './session-lock';

describe('blocco della sessione', () => {
  let session: SessionService;
  let http: HttpTestingController;

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.stubGlobal('BroadcastChannel', undefined);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([sessionExpiredInterceptor])),
        provideHttpClientTesting(),
        SessionLock,
      ],
    });
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    session = TestBed.inject(SessionService);
    http = TestBed.inject(HttpTestingController);
    // La sessione di partenza ha il vault aperto.
    await openKeyring(TestBed.inject(VaultKeyring));
    const boot = session.bootstrap();
    http.expectOne('/api/account/me').flush(ACCOUNT);
    await boot;
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('dopo i minuti scelti senza attività blocca anche sul server', () => {
    TestBed.inject(PreferencesService).settings.set({ ...DEFAULT_SETTINGS, autoLockMinutes: 2 });
    TestBed.inject(SessionLock);

    vi.advanceTimersByTime(90_000);
    window.dispatchEvent(new Event('keydown'));
    vi.advanceTimersByTime(110_000);
    expect(session.locked()).toBe(false);

    vi.advanceTimersByTime(15_000);
    expect(session.locked()).toBe(true);
    http.expectOne('/api/auth/blocca').flush(null);
  });

  it('una risposta 423 porta alla schermata di blocco', () => {
    TestBed.inject(HttpClient)
      .get('/api/password')
      .subscribe({ error: () => undefined });
    http.expectOne('/api/password').flush('', { status: 423, statusText: 'Locked' });

    expect(session.locked()).toBe(true);
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(['/blocco']);
  });
});
