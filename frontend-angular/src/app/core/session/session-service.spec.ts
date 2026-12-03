import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { ACCOUNT } from '../../testing/fixtures';
import { fastDerivation } from '../../testing/crypto';
import { KeyService } from '../crypto/key-service';
import { VaultKeyring } from '../crypto/vault-keyring';
import { MalformedRecoveryKeyError, SessionService } from './session-service';

const CREDENTIALS = {
  username: 'mario.rossi',
  email: ACCOUNT.email,
  password: 'una-password-1',
  accettaTermini: true,
};

describe('SessionService', () => {
  let session: SessionService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        fastDerivation,
      ],
    });
    session = TestBed.inject(SessionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  /** La richiesta parte dopo qualche passo di crittografia: la si aspetta. */
  const next = (url: string) => vi.waitFor(() => http.expectOne(url));

  const legacy = { cifrato: false, sale: null, kdf: null };

  /** Le chiavi di un account già cifrato, come le conserverebbe il server. */
  async function stored() {
    const keys = TestBed.inject(KeyService);
    const vaultKey = keys.newVaultKey();
    return keys.createCredentials(CREDENTIALS.password, vaultKey);
  }

  async function signInEncrypted() {
    const credentials = await stored();
    const { sale, kdf, chiaveVault } = credentials;
    const result = firstValueFrom(
      session.login({ email: ACCOUNT.email, password: CREDENTIALS.password }),
    );
    http.expectOne('/api/auth/prelogin').flush({ cifrato: true, sale, kdf });
    const login = await next('/api/auth/login');
    login.flush(ACCOUNT);
    (await next('/api/auth/chiave')).flush({ sale, kdf, chiaveVault });
    await result;
    return { credentials, body: login.request.body };
  }

  describe('bootstrap', () => {
    it('200: la sessione è attiva', async () => {
      const done = session.bootstrap();
      http.expectOne('/api/account/me').flush(ACCOUNT);
      await done;

      expect(session.isAuthenticated()).toBe(true);
      expect(session.account()?.username).toBe('mario.rossi');
      expect(session.serverUnreachable()).toBe(false);
    });

    it('401: nessuna sessione, server raggiungibile', async () => {
      const done = session.bootstrap();
      http.expectOne('/api/account/me').flush('', { status: 401, statusText: 'Unauthorized' });
      await done;

      expect(session.isAuthenticated()).toBe(false);
      expect(session.serverUnreachable()).toBe(false);
    });

    it("server spento: l'app parte comunque e lo segnala", async () => {
      const done = session.bootstrap();
      http.expectOne('/api/account/me').error(new ProgressEvent('error'), { status: 0 });
      await done;

      expect(session.isAuthenticated()).toBe(false);
      expect(session.serverUnreachable()).toBe(true);
    });
  });

  describe('register', () => {
    it('registra senza mandare la password, poi accede e apre il vault', async () => {
      const result = firstValueFrom(session.register(CREDENTIALS));

      const registration = await next('/api/account');
      const body = registration.request.body;
      expect(JSON.stringify(body)).not.toContain(CREDENTIALS.password);
      expect(body).toMatchObject({ username: CREDENTIALS.username, email: CREDENTIALS.email });
      registration.flush({ daVerificare: false });

      const login = await next('/api/auth/login');
      expect(login.request.body).toEqual({ email: CREDENTIALS.email, password: body.password });
      login.flush(ACCOUNT);

      const { signedIn, recoveryKey } = await result;
      expect(signedIn).toBe(true);
      expect(recoveryKey).toHaveLength(64);
      expect(session.isAuthenticated()).toBe(true);
      expect(TestBed.inject(VaultKeyring).ready()).toBe(true);
    });

    it("se l'accesso automatico fallisce la chiave di recupero arriva lo stesso", async () => {
      const result = firstValueFrom(session.register(CREDENTIALS));
      (await next('/api/account')).flush({ daVerificare: false });
      (await next('/api/auth/login')).flush('', { status: 500, statusText: 'Server Error' });

      await expect(result).resolves.toMatchObject({ signedIn: false });
      expect(session.isAuthenticated()).toBe(false);
    });

    it("con la verifica dell'email non tenta l'accesso", async () => {
      const result = firstValueFrom(session.register(CREDENTIALS));
      (await next('/api/account')).flush({ daVerificare: true });

      await expect(result).resolves.toMatchObject({ needsEmailCheck: true, signedIn: false });
      http.expectNone('/api/auth/login');
      expect(session.isAuthenticated()).toBe(false);
    });

    it("un 409 sulla registrazione resta un errore HTTP, non viene tentato l'accesso", async () => {
      const result = firstValueFrom(session.register(CREDENTIALS)).catch(
        (caught: unknown) => caught,
      );
      (await next('/api/account')).flush(
        { detail: 'Email già in uso' },
        { status: 409, statusText: 'Conflict' },
      );

      const error = await result;
      expect(error).toBeInstanceOf(HttpErrorResponse);
      expect((error as HttpErrorResponse).status).toBe(409);
      http.expectNone('/api/auth/login');
    });
  });

  describe('vault cifrato', () => {
    it('accesso: al server va la chiave di accesso, non la password', async () => {
      const { credentials, body } = await signInEncrypted();

      expect(body.password).toBe(credentials.password);
      expect(body.password).not.toBe(CREDENTIALS.password);
      expect(TestBed.inject(VaultKeyring).ready()).toBe(true);
    });

    it('il blocco butta la chiave; lo sblocco la riapre', async () => {
      const { credentials } = await signInEncrypted();
      const keyring = TestBed.inject(VaultKeyring);

      vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      session.lock();
      http.expectOne('/api/auth/blocca').flush(null);
      expect(keyring.ready()).toBe(false);

      const result = firstValueFrom(session.unlock(CREDENTIALS.password), {
        defaultValue: undefined,
      });
      const { sale, kdf, chiaveVault } = credentials;
      http.expectOne('/api/auth/chiave').flush({ sale, kdf, chiaveVault });
      const unlock = await next('/api/auth/sblocca');
      expect(unlock.request.body).toEqual({ password: credentials.password });
      unlock.flush(null);
      await result;

      expect(session.locked()).toBe(false);
      expect(keyring.ready()).toBe(true);
    });

    it('dopo un ricaricamento la sessione c’è ma il vault è chiuso', async () => {
      const boot = session.bootstrap();
      http.expectOne('/api/account/me').flush(ACCOUNT);
      await boot;

      expect(session.locked()).toBe(true);
    });

    it('chiave di recupero scritta male: nessuna richiesta', async () => {
      await expect(
        firstValueFrom(session.startRecovery(ACCOUNT.email, 'troppo corta')),
      ).rejects.toBeInstanceOf(MalformedRecoveryKeyError);
    });
  });

  describe('login e logout', () => {
    it("login: imposta l'account e azzera l'avviso", async () => {
      session.notice.set('La sessione è scaduta. Accedi di nuovo.');

      const result = firstValueFrom(session.login({ email: ACCOUNT.email, password: 'x' }));
      http.expectOne('/api/auth/prelogin').flush(legacy);
      (await next('/api/auth/login')).flush(ACCOUNT);
      await result;

      expect(session.isAuthenticated()).toBe(true);
      expect(session.notice()).toBeNull();
    });

    it("logout: svuota l'account", async () => {
      const boot = session.bootstrap();
      http.expectOne('/api/account/me').flush(ACCOUNT);
      await boot;

      const result = firstValueFrom(session.logout(), { defaultValue: undefined });
      http.expectOne('/api/auth/logout').flush(null);
      await result;

      expect(session.isAuthenticated()).toBe(false);
    });

    it('logout con 401: la sessione era già chiusa, è un successo', async () => {
      const result = firstValueFrom(session.logout(), { defaultValue: undefined });
      http.expectOne('/api/auth/logout').flush('', { status: 401, statusText: 'Unauthorized' });

      await expect(result).resolves.toBeUndefined();
    });

    it("logout con altri errori: l'errore arriva a chi chiama e la sessione resta", async () => {
      const boot = session.bootstrap();
      http.expectOne('/api/account/me').flush(ACCOUNT);
      await boot;

      const result = firstValueFrom(session.logout(), { defaultValue: undefined });
      http.expectOne('/api/auth/logout').flush('', { status: 500, statusText: 'Server Error' });

      await expect(result).rejects.toBeInstanceOf(HttpErrorResponse);
      expect(session.isAuthenticated()).toBe(true);
    });
  });

  describe('avatar', () => {
    it("la risposta aggiorna l'account in memoria", async () => {
      const boot = session.bootstrap();
      http.expectOne('/api/account/me').flush(ACCOUNT);
      await boot;

      session.updateAvatarColor('#e4f45e').subscribe();
      http
        .expectOne('/api/account/me/avatar/colore')
        .flush({ ...ACCOUNT, avatarColore: '#e4f45e' });

      expect(session.account()?.avatarColore).toBe('#e4f45e');
    });

    it("una risposta arrivata a sessione chiusa non fa rientrare l'utente", () => {
      session.removeAvatarImage().subscribe();
      http.expectOne('/api/account/me/avatar/immagine').flush(ACCOUNT);

      expect(session.isAuthenticated()).toBe(false);
    });
  });

  describe('expire', () => {
    it('senza sessione non fa nulla (nessun avviso a vuoto)', () => {
      session.expire();

      expect(session.notice()).toBeNull();
    });
  });
});
