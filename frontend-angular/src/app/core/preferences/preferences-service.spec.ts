import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { openKeyring } from '../../testing/crypto';
import { SecureClipboard } from '../../shared/secure-clipboard';
import { PreferencesApi, SealedPreferences } from '../api/preferences-api';
import { Sealed } from '../crypto/crypto';
import { VaultKeyring } from '../crypto/vault-keyring';
import { EncryptedPreferences } from './encrypted-preferences';
import { PreferencesService } from './preferences-service';
import { DEFAULT_SETTINGS, readSettings } from './settings';

describe('preferenze cifrate', () => {
  it('partono cifrate; quelle illeggibili si saltano', async () => {
    let stored: SealedPreferences = {};
    TestBed.configureTestingModule({
      providers: [
        {
          provide: PreferencesApi,
          useValue: {
            read: () => of(stored),
            write: (kind: string, sealed: Sealed) => {
              stored = { ...stored, [kind]: sealed };
              return of(undefined);
            },
          },
        },
      ],
    });
    await openKeyring(TestBed.inject(VaultKeyring));
    const preferences = TestBed.inject(EncryptedPreferences);

    await firstValueFrom(preferences.write('regole', { lunghezza: 'segreta' }), {
      defaultValue: undefined,
    });
    expect(JSON.stringify(stored)).not.toContain('segreta');
    stored = { ...stored, impostazioni: stored['regole'] };

    // Un blocco spostato su un altro tipo non si apre.
    await expect(firstValueFrom(preferences.read())).resolves.toEqual({
      regole: { lunghezza: 'segreta' },
    });
  });
});

describe('preferenze', () => {
  const api = { read: vi.fn(), write: vi.fn() };
  const create = () => {
    TestBed.configureTestingModule({
      providers: [{ provide: EncryptedPreferences, useValue: api }],
    });
    return TestBed.inject(PreferencesService);
  };

  it('ignora i valori non validi', () => {
    const settings = readSettings({
      theme: 'dark',
      accent: 'fucsia',
      textScale: 300,
      clipboardSeconds: 5,
    });
    expect(settings).toEqual({ ...DEFAULT_SETTINGS, theme: 'dark', clipboardSeconds: 10 });
  });

  it('le applica alla pagina e agli appunti', () => {
    api.read.mockReturnValue(
      of({ impostazioni: { theme: 'dark', textScale: 125, clipboardSeconds: 45 } }),
    );
    const service = create();
    service.load();
    TestBed.tick();
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(document.documentElement.style.fontSize).toBe('125%');
    expect(TestBed.inject(SecureClipboard).seconds()).toBe(45);

    service.reset();
    TestBed.tick();
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(document.documentElement.style.fontSize).toBe('');
  });

  it('se il salvataggio fallisce torna al valore di prima', () => {
    api.write.mockReturnValue(throwError(() => new Error('no')));
    const service = create();
    service
      .saveSettings({ ...DEFAULT_SETTINGS, theme: 'dark' })
      .subscribe({ error: () => undefined });
    expect(service.settings().theme).toBe('light');
  });
});
