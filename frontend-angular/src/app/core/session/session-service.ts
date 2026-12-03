import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, defer, firstValueFrom, from, of, tap, throwError } from 'rxjs';

import { AccountApi } from '../api/account-api';
import { UserError, errorStatus } from '../api/api-error';
import { AuthApi } from '../api/auth-api';
import { AvatarApi } from '../api/avatar-api';
import {
  AccountDto,
  AccountInput,
  AccountUpdate,
  DeleteAccountInput,
  LoginInput,
} from '../api/models';
import { Bytes } from '../crypto/bytes';
import { KeyService } from '../crypto/key-service';
import { VaultKeyring } from '../crypto/vault-keyring';

export interface Registration {
  /** Da mostrare subito: dopo non la si può più rileggere. */
  recoveryKey: string;
  /** false: l'account c'è, ma l'accesso automatico non è riuscito (o va prima confermata l'email). */
  signedIn: boolean;
  /** true: si entra solo dopo aver aperto il link spedito per email. */
  needsEmailCheck: boolean;
}

/** Ciò che resta in memoria tra i due passi del recupero. */
export interface RecoveryContext {
  email: string;
  chiaveRecupero: string;
  vaultKey: Bytes;
}

/** La chiave di recupero scritta non ha la forma giusta. */
export class MalformedRecoveryKeyError extends UserError {
  constructor() {
    super('La chiave di recupero ha 52 caratteri: controlla di averla copiata tutta.');
  }
}

/**
 * Stato della sessione. La sessione vera è il cookie HttpOnly gestito dal browser: qui si tiene
 * "chi sono" (l'AccountDto) e, nel portachiavi, la chiave del vault. Tutto in memoria.
 *
 * La password principale non lascia mai il browser: se ne ricavano una chiave di accesso, che è
 * ciò che il server controlla, e una chiave di cifratura che apre il vault.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly accountApi = inject(AccountApi);
  private readonly authApi = inject(AuthApi);
  private readonly avatarApi = inject(AvatarApi);
  private readonly keys = inject(KeyService);
  private readonly keyring = inject(VaultKeyring);
  private readonly router = inject(Router);

  private readonly current = signal<AccountDto | null>(null);

  readonly account = this.current.asReadonly();
  readonly isAuthenticated = computed(() => this.current() !== null);

  /** Sessione aperta ma ferma: serve di nuovo la password. */
  readonly locked = signal(false);

  /** Avviso da mostrare nella pagina di accesso (sessione scaduta, account eliminato...). */
  readonly notice = signal<string | null>(null);

  /** true se all'avvio il server non ha risposto (diverso da "non sei loggato"). */
  readonly serverUnreachable = signal(false);

  /**
   * Chiamata all'avvio, prima delle rotte: 200 = sessione attiva, 401 = nessuna sessione.
   * Serve anche a ricevere il cookie XSRF-TOKEN. Non fallisce mai: l'app deve partire comunque.
   */
  async bootstrap(): Promise<void> {
    try {
      const account = await firstValueFrom(this.accountApi.me());
      this.current.set(account);
      // Dopo un ricaricamento la chiave del vault non c'è più: si riparte dallo sblocco.
      this.locked.set(account.cifrato && !this.keyring.ready());
    } catch (error) {
      this.current.set(null);
      this.serverUnreachable.set(errorStatus(error) !== 401);
    }
  }

  // ---------------------------------------------------------------- accesso

  login(input: LoginInput): Observable<AccountDto> {
    return task(async () => {
      const params = await firstValueFrom(this.authApi.prelogin(input.email));
      // Account nato prima della cifratura nel browser: entra come allora, poi si converte.
      if (!params.cifrato || !params.sale || !params.kdf) {
        const account = await firstValueFrom(this.authApi.login(input));
        this.signIn(account);
        return account;
      }
      const keys = await this.keys.derive(input.password, params.sale, params.kdf);
      const account = await firstValueFrom(
        this.authApi.login({ ...input, password: keys.accessKey }),
      );
      try {
        await this.openVault(keys.encKey);
      } catch (error) {
        // Una sessione senza vault non serve a nulla.
        this.authApi.logout().subscribe({ error: () => undefined });
        throw error;
      }
      this.signIn(account);
      return account;
    });
  }

  /** Crea le chiavi, registra l'account e, se non serve confermare l'email, apre la sessione. */
  register(input: AccountInput & { accettaTermini: boolean }): Observable<Registration> {
    return task(async () => {
      const vaultKey = this.keys.newVaultKey();
      try {
        const credentials = await this.keys.createCredentials(input.password, vaultKey);
        const recovery = await this.keys.createRecovery(vaultKey);
        const { daVerificare } = await firstValueFrom(
          this.accountApi.register({
            username: input.username,
            email: input.email,
            ...credentials,
            chiaveRecupero: recovery.chiaveRecupero,
            chiaveVaultRecupero: recovery.chiaveVaultRecupero,
            accettaTermini: input.accettaTermini,
          }),
        );
        if (daVerificare) {
          return { recoveryKey: recovery.display, signedIn: false, needsEmailCheck: true };
        }
        try {
          const account = await firstValueFrom(
            this.authApi.login({ email: input.email, password: credentials.password }),
          );
          await this.keyring.open(vaultKey);
          this.signIn(account);
          return { recoveryKey: recovery.display, signedIn: true, needsEmailCheck: false };
        } catch {
          return { recoveryKey: recovery.display, signedIn: false, needsEmailCheck: false };
        }
      } finally {
        vaultKey.fill(0);
      }
    });
  }

  // ---------------------------------------------------------------- blocco

  lock(): void {
    if (this.current() === null || this.locked()) {
      return;
    }
    // Lo schermo si blocca subito, senza aspettare la risposta.
    this.authApi.lock().subscribe({ error: () => undefined });
    this.markLocked();
  }

  /** La sessione risulta bloccata (qui, in un'altra scheda o secondo il server). */
  markLocked(): void {
    if (this.current() === null || this.locked()) {
      return;
    }
    this.keyring.clear();
    this.locked.set(true);
    void this.router.navigate(['/blocco']);
  }

  unlock(password: string): Observable<void> {
    return task(async () => {
      if (this.current()?.cifrato === false) {
        await firstValueFrom(this.authApi.unlock(password));
      } else {
        const wrapped = await firstValueFrom(this.authApi.vaultKey());
        const keys = await this.keys.derive(password, wrapped.sale, wrapped.kdf);
        // Prima il server (che conta i tentativi), poi la chiave.
        await firstValueFrom(this.authApi.unlock(keys.accessKey));
        await this.openVault(keys.encKey, wrapped.chiaveVault);
      }
      this.locked.set(false);
    });
  }

  logout(): Observable<void> {
    return this.authApi.logout().pipe(
      // Un 401 vuol dire che la sessione era già chiusa: l'obiettivo è comunque raggiunto.
      catchError((error) => (errorStatus(error) === 401 ? of(undefined) : throwError(() => error))),
      tap(() => this.end()),
    );
  }

  // ---------------------------------------------------------------- conferme e credenziali

  /** Ciò che il server si aspetta quando richiede di nuovo la password. */
  async accessKey(password: string): Promise<string> {
    if (this.current()?.cifrato === false) {
      return password;
    }
    const wrapped = await firstValueFrom(this.authApi.vaultKey());
    return (await this.keys.derive(password, wrapped.sale, wrapped.kdf)).accessKey;
  }

  /** Cambia la password principale: le voci restano come sono, si riavvolge solo la chiave. */
  changePassword(current: string, next: string): Observable<void> {
    return task(() =>
      this.withVaultKey(current, async (vaultKey, passwordAttuale) => {
        const credentials = await this.keys.createCredentials(next, vaultKey);
        await firstValueFrom(
          this.accountApi.changeCredentials({ passwordAttuale, ...credentials }),
        );
      }),
    );
  }

  /** Nuova chiave di recupero: la precedente smette di valere. Restituisce quella da mostrare. */
  renewRecoveryKey(current: string): Observable<string> {
    return task(() =>
      this.withVaultKey(current, async (vaultKey, passwordAttuale) => {
        const recovery = await this.keys.createRecovery(vaultKey);
        await firstValueFrom(
          this.accountApi.changeRecovery({
            passwordAttuale,
            chiaveRecupero: recovery.chiaveRecupero,
            chiaveVaultRecupero: recovery.chiaveVaultRecupero,
          }),
        );
        return recovery.display;
      }),
    );
  }

  // ---------------------------------------------------------------- recupero

  startRecovery(email: string, recoveryKey: string): Observable<RecoveryContext> {
    return task(async () => {
      const keys = await this.keys.readRecoveryKey(recoveryKey);
      if (!keys) {
        throw new MalformedRecoveryKeyError();
      }
      const { chiaveVaultRecupero } = await firstValueFrom(
        this.authApi.startRecovery(email, keys.accessKey),
      );
      const vaultKey = await this.keys.openWithRecovery(keys.encKey, chiaveVaultRecupero);
      return { email, chiaveRecupero: keys.accessKey, vaultKey };
    });
  }

  /** Nuova password, nuova chiave di recupero e accesso. Restituisce la chiave da mostrare. */
  completeRecovery(
    context: RecoveryContext,
    password: string,
    codice?: string,
  ): Observable<string> {
    return task(async () => {
      const credentials = await this.keys.createCredentials(password, context.vaultKey);
      const recovery = await this.keys.createRecovery(context.vaultKey);
      const account = await firstValueFrom(
        this.authApi.completeRecovery({
          email: context.email,
          chiaveRecupero: context.chiaveRecupero,
          ...(codice ? { codice } : {}),
          ...credentials,
          nuovaChiaveRecupero: recovery.chiaveRecupero,
          chiaveVaultRecupero: recovery.chiaveVaultRecupero,
        }),
      );
      await this.keyring.open(context.vaultKey);
      context.vaultKey.fill(0);
      this.signIn(account);
      return recovery.display;
    });
  }

  /** L'account è appena stato convertito: da qui in poi si lavora con la chiave del vault. */
  async converted(vaultKey: Bytes): Promise<void> {
    await this.keyring.open(vaultKey);
    this.current.update((account) => account && { ...account, cifrato: true });
  }

  // ---------------------------------------------------------------- account

  updateAccount(changes: AccountUpdate): Observable<AccountDto> {
    return task(async () => {
      const body = { ...changes };
      if (body.passwordAttuale !== undefined) {
        body.passwordAttuale = await this.accessKey(body.passwordAttuale);
      }
      const account = await firstValueFrom(this.accountApi.update(body));
      this.current.set(account);
      return account;
    });
  }

  /** Conferma il nuovo indirizzo con il token del link ricevuto. */
  confirmEmail(token: string): Observable<AccountDto> {
    return this.accountApi.confirmEmail(token).pipe(tap((account) => this.refresh(account)));
  }

  updateAvatarColor(color: string): Observable<AccountDto> {
    return this.avatarApi.setColor(color).pipe(tap((account) => this.refresh(account)));
  }

  uploadAvatar(image: Blob): Observable<AccountDto> {
    return this.avatarApi.upload(image).pipe(tap((account) => this.refresh(account)));
  }

  removeAvatarImage(): Observable<AccountDto> {
    return this.avatarApi.removeImage().pipe(tap((account) => this.refresh(account)));
  }

  deleteAccount(input: DeleteAccountInput): Observable<void> {
    return task(async () => {
      const password = await this.accessKey(input.password);
      await firstValueFrom(this.accountApi.remove({ ...input, password }));
      this.end();
    });
  }

  /** Chiamata dall'interceptor quando una richiesta riceve 401 con la sessione scaduta. */
  expire(): void {
    if (this.current() === null) {
      return;
    }
    this.end();
    this.notice.set('La sessione è scaduta. Accedi di nuovo.');
    void this.router.navigate(['/login']);
  }

  // ---------------------------------------------------------------- interno

  private async openVault(encKey: CryptoKey, wrapped?: { iv: string; ct: string }): Promise<void> {
    const sealed = wrapped ?? (await firstValueFrom(this.authApi.vaultKey())).chiaveVault;
    const vaultKey = await this.keys.openVaultKey(encKey, sealed);
    await this.keyring.open(vaultKey);
    vaultKey.fill(0);
  }

  /** Riapre la chiave del vault con la password attuale, la usa e la butta. */
  private async withVaultKey<T>(
    password: string,
    action: (vaultKey: Bytes, accessKey: string) => Promise<T>,
  ): Promise<T> {
    const wrapped = await firstValueFrom(this.authApi.vaultKey());
    const keys = await this.keys.derive(password, wrapped.sale, wrapped.kdf);
    const vaultKey = await this.keys.openVaultKey(keys.encKey, wrapped.chiaveVault);
    try {
      return await action(vaultKey, keys.accessKey);
    } finally {
      vaultKey.fill(0);
    }
  }

  /** Una risposta arrivata dopo l'uscita non deve far "rientrare" l'utente. */
  private refresh(account: AccountDto): void {
    if (this.current()?.id === account.id) {
      this.current.set(account);
    }
  }

  private end(): void {
    this.keyring.clear();
    this.current.set(null);
    this.locked.set(false);
  }

  private signIn(account: AccountDto): void {
    this.locked.set(false);
    this.notice.set(null);
    this.serverUnreachable.set(false);
    this.current.set(account);
  }
}

/** Operazioni a più passi (richieste e crittografia) esposte come Observable, avviate all'iscrizione. */
function task<T>(action: () => Promise<T>): Observable<T> {
  return defer(() => from(action()));
}
