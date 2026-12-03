import { TestBed } from '@angular/core/testing';

import { fastDerivation } from '../../testing/crypto';
import { DEFAULT_KDF, acceptableKdf, runArgon2 } from './argon2';
import { randomBytes, toBase64, utf8 } from './bytes';
import { AAD, importAesKey, openJson, sealJson, splitKey } from './crypto';
import { KeyService, WrongPasswordError } from './key-service';
import { formatRecoveryKey, parseRecoveryKey } from './recovery-format';
import { VaultKeyring } from './vault-keyring';

describe('blocchi cifrati', () => {
  it('si riaprono solo con la stessa chiave e lo stesso contesto', async () => {
    const key = await importAesKey(randomBytes(32));
    const sealed = await sealJson(key, { password: 'segreta' }, AAD.entry('a'));

    await expect(openJson(key, sealed, AAD.entry('a'))).resolves.toEqual({ password: 'segreta' });
    await expect(openJson(key, sealed, AAD.entry('b'))).rejects.toThrow();
    await expect(
      openJson(await importAesKey(randomBytes(32)), sealed, AAD.entry('a')),
    ).rejects.toThrow();
    expect(atob(sealed.ct)).not.toContain('segreta');
  });

  it('ogni cifratura usa un vettore nuovo', async () => {
    const key = await importAesKey(randomBytes(32));
    const first = await sealJson(key, 'x', AAD.backup);
    const second = await sealJson(key, 'x', AAD.backup);

    expect(first.iv).not.toBe(second.iv);
    expect(first.ct).not.toBe(second.ct);
  });

  it('la chiave di accesso dipende dall’uso del segreto', async () => {
    const secret = randomBytes(32);
    const master = await splitKey(secret, 'master');
    const recovery = await splitKey(secret, 'recupero');

    expect(master.accessKey).not.toBe(recovery.accessKey);
    expect(master.accessKey).not.toBe(toBase64(secret));
    expect(master.encKey.extractable).toBe(false);
  });
});

describe('Argon2id', () => {
  it('stessa password e stesso sale danno la stessa chiave, anche scritta in un altro modo', async () => {
    const salt = utf8('0123456789abcdef');
    const kdf = { memoria: 19 * 1024, iterazioni: 2, parallelismo: 1 };
    const composed = await runArgon2({ password: 'città', salt, kdf });
    const decomposed = await runArgon2({ password: 'città', salt, kdf });

    expect(composed).toHaveLength(32);
    expect(decomposed).toEqual(composed);
  });

  it('rifiuta parametri troppo deboli', async () => {
    expect(acceptableKdf(DEFAULT_KDF)).toBe(true);
    expect(acceptableKdf({ ...DEFAULT_KDF, memoria: 1024 })).toBe(false);
    expect(acceptableKdf({ ...DEFAULT_KDF, iterazioni: 1 })).toBe(false);
    await expect(
      runArgon2({ password: 'x', salt: randomBytes(16), kdf: { ...DEFAULT_KDF, memoria: 8 } }),
    ).rejects.toThrow();
  });
});

describe('chiave di recupero', () => {
  it('va e torna, perdonando minuscole, spazi e lettere simili a cifre', () => {
    const bytes = randomBytes(32);
    const text = formatRecoveryKey(bytes);

    expect(text).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){12}[0-9A-HJKMNP-TV-Z]{4}$/);
    expect(parseRecoveryKey(text)).toEqual(bytes);
    expect(parseRecoveryKey(` ${text.toLowerCase().replace(/-/g, ' ')} `)).toEqual(bytes);
    expect(parseRecoveryKey(text.replace(/0/g, 'o').replace(/1/g, 'l'))).toEqual(bytes);
    expect(parseRecoveryKey(text.slice(2))).toBeNull();
  });
});

describe('schema delle chiavi', () => {
  let keys: KeyService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [fastDerivation] });
    keys = TestBed.inject(KeyService);
  });

  it('la chiave del vault si riapre con la password e con la chiave di recupero', async () => {
    const vaultKey = keys.newVaultKey();
    const credentials = await keys.createCredentials('una frase lunga abbastanza', vaultKey);
    const recovery = await keys.createRecovery(vaultKey);

    const master = await keys.derive(
      'una frase lunga abbastanza',
      credentials.sale,
      credentials.kdf,
    );
    expect(master.accessKey).toBe(credentials.password);
    await expect(keys.openVaultKey(master.encKey, credentials.chiaveVault)).resolves.toEqual(
      vaultKey,
    );

    const rescue = (await keys.readRecoveryKey(recovery.display))!;
    expect(rescue.accessKey).toBe(recovery.chiaveRecupero);
    await expect(
      keys.openWithRecovery(rescue.encKey, recovery.chiaveVaultRecupero),
    ).resolves.toEqual(vaultKey);
  });

  it('con la password sbagliata non si apre', async () => {
    const credentials = await keys.createCredentials('quella giusta', keys.newVaultKey());
    const wrong = await keys.derive('quella sbagliata', credentials.sale, credentials.kdf);

    await expect(keys.openVaultKey(wrong.encKey, credentials.chiaveVault)).rejects.toBeInstanceOf(
      WrongPasswordError,
    );
  });

  it('bloccato, il portachiavi non cifra né decifra', async () => {
    const keyring = TestBed.inject(VaultKeyring);
    await keyring.open(randomBytes(32));
    const sealed = await keyring.seal('x', AAD.backup);
    keyring.clear();

    expect(keyring.ready()).toBe(false);
    await expect(keyring.unseal(sealed, AAD.backup)).rejects.toThrow('bloccato');
  });
});
