import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, throwError } from 'rxjs';

import { BatchImportInput, EntryUpdateInput, NewEntryInput, VoceDto } from '../../core/api/models';
import { PasswordApi } from '../../core/api/password-api';
import { PreferencesApi, SealedPreferences } from '../../core/api/preferences-api';
import { Sealed } from '../../core/crypto/crypto';
import { VaultKeyring } from '../../core/crypto/vault-keyring';
import { openKeyring, sealedEntry } from '../../testing/crypto';
import { makePassword } from '../../testing/fixtures';
import { VaultService } from './vault-service';

/** Un server in memoria: conosce solo blocchi cifrati. */
function createServer() {
  let voci: VoceDto[] = [];
  let preferences: SealedPreferences = {};
  let nextId = 100;
  const add = (input: NewEntryInput): VoceDto => {
    const voce = {
      id: nextId++,
      ...input,
      creazionePassword: '2026-12-03',
      eliminataIl: null,
      versione: 0,
    };
    voci = [...voci, voce];
    return voce;
  };
  const change = (id: number, input: EntryUpdateInput): VoceDto => {
    const current = voci.find((voce) => voce.id === id)!;
    const updated = { ...current, dati: input.dati, versione: current.versione + 1 };
    voci = voci.map((voce) => (voce.id === id ? updated : voce));
    return updated;
  };
  const api = {
    list: vi.fn(() => of(voci)),
    create: vi.fn((input: NewEntryInput) => of(add(input))),
    update: vi.fn((id: number, input: EntryUpdateInput) => of(change(id, input))),
    importBatch: vi.fn((input: BatchImportInput) =>
      of([...input.aggiornate.map((item) => change(item.id, item)), ...input.nuove.map(add)]),
    ),
    remove: vi.fn((id: number) => {
      voci = voci.filter((voce) => voce.id !== id);
      return of(undefined);
    }),
  };
  const preferencesApi = {
    read: () => of(preferences),
    write: (kind: string, sealed: Sealed) => {
      preferences = { ...preferences, [kind]: sealed };
      return of(undefined);
    },
  };
  return {
    api,
    preferencesApi,
    seed: (list: VoceDto[]) => (voci = list),
    stored: () => JSON.stringify([voci, preferences]),
  };
}

describe('VaultService', () => {
  let server: ReturnType<typeof createServer>;

  beforeEach(async () => {
    server = createServer();
    TestBed.configureTestingModule({
      providers: [
        VaultService,
        { provide: PasswordApi, useValue: server.api },
        { provide: PreferencesApi, useValue: server.preferencesApi },
      ],
    });
    const keyring = TestBed.inject(VaultKeyring);
    await openKeyring(keyring);
    server.seed(
      await Promise.all(
        [makePassword(1, 'Gmail'), makePassword(2, 'Banca'), makePassword(3, 'GitHub')].map(
          (item) => sealedEntry(keyring, item),
        ),
      ),
    );
  });

  async function create(): Promise<VaultService> {
    const service = TestBed.inject(VaultService);
    await vi.waitFor(() => expect(service.status()).not.toBe('loading'));
    return service;
  }

  const names = (service: VaultService) => service.items().map((item) => item.nomePassword);

  const INPUT = {
    nomePassword: 'Zeta',
    password: 'parola-riservata',
    link: 'zeta.example',
    username: 'utente-riservato',
    note: null,
  };

  it('scarica, decifra e ordina per nome', async () => {
    const service = await create();

    expect(names(service)).toEqual(['Banca', 'GitHub', 'Gmail']);
    expect(service.total()).toBe(3);
    expect(service.view()).toBe('list');
  });

  it('errore di caricamento: vista "error", poi "Riprova" lo recupera', async () => {
    server.api.list.mockReturnValueOnce(throwError(() => new Error('boom')));
    const service = await create();
    expect(service.view()).toBe('error');

    service.reload();

    await vi.waitFor(() => expect(service.view()).toBe('list'));
  });

  it('cerca in memoria, dopo una pausa, senza chiedere nulla al server', async () => {
    const service = await create();
    server.api.list.mockClear();

    service.setQuery('git');
    expect(service.term()).toBe('');

    await vi.waitFor(() => expect(names(service)).toEqual(['GitHub']));
    expect(service.total()).toBe(3);
    service.setQuery('zzz');
    await vi.waitFor(() => expect(service.view()).toBe('no-results'));
    service.clearQuery();
    expect(names(service)).toHaveLength(3);
    expect(server.api.list).not.toHaveBeenCalled();
  });

  it('ciò che si salva arriva al server solo cifrato', async () => {
    const service = await create();

    await firstValueFrom(service.create(INPUT));

    await vi.waitFor(() => expect(names(service)).toEqual(['Banca', 'GitHub', 'Gmail', 'Zeta']));
    expect(server.stored()).not.toContain('Zeta');
    expect(server.stored()).not.toContain('riservat');
  });

  it('cambiando la password la precedente resta nella cronologia', async () => {
    const service = await create();
    const item = service.items()[0]!;

    await firstValueFrom(
      service.update(item.id, { ...INPUT, password: 'nuova', versione: item.versione }),
    );

    await expect(firstValueFrom(service.history(item.id))).resolves.toMatchObject([
      { password: 'secret-2' },
    ]);
  });

  it('un conflitto (409) rilegge il vault', async () => {
    const service = await create();
    server.api.update.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 409 })));
    server.api.list.mockClear();

    await expect(
      firstValueFrom(service.update(1, { ...INPUT, versione: 0 })),
    ).rejects.toBeInstanceOf(HttpErrorResponse);
    expect(server.api.list).toHaveBeenCalled();
  });

  it('non cifra una voce incompleta', async () => {
    const service = await create();

    await expect(firstValueFrom(service.create({ ...INPUT, link: '' }))).rejects.toThrow(
      'Manca il link',
    );
    expect(server.api.create).not.toHaveBeenCalled();
  });

  it('importazione: nuove e aggiornate in una sola richiesta', async () => {
    const service = await create();

    const result = await firstValueFrom(
      service.importEntries({
        nuove: [INPUT],
        aggiornate: [{ id: 1, input: { ...INPUT, nomePassword: 'Gmail', password: 'altra' } }],
      }),
    );

    expect(result).toEqual({ aggiunte: 1, aggiornate: 1 });
    expect(server.api.importBatch).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(service.total()).toBe(4));
  });

  it("l'esito del controllo violazioni si salva cifrato e decade se la password cambia", async () => {
    const service = await create();

    await firstValueFrom(service.saveBreachResults([{ id: 1, violazioni: 12, versione: 0 }]));
    const find = async () =>
      (await firstValueFrom(service.listAll())).find((item) => item.id === 1)!;
    expect((await find()).violazioni).toBe(12);

    await firstValueFrom(service.update(1, { ...INPUT, password: 'diversa', versione: 0 }));
    expect((await find()).violazioni).toBeNull();
  });
});
