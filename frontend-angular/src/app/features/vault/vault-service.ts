import { Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  BehaviorSubject,
  Observable,
  Subject,
  catchError,
  combineLatest,
  debounce,
  defer,
  distinctUntilChanged,
  firstValueFrom,
  forkJoin,
  from,
  map,
  of,
  startWith,
  switchMap,
  tap,
  timer,
} from 'rxjs';

import { UserError, errorMessage, errorStatus } from '../../core/api/api-error';
import {
  EsitoViolazioniInput,
  PasswordDto,
  PasswordInput,
  PasswordStoricoDto,
} from '../../core/api/models';
import { PasswordApi } from '../../core/api/password-api';
import {
  EncryptedPreferences,
  OpenPreferences,
} from '../../core/preferences/encrypted-preferences';
import { EntryCipher } from './entry-cipher';
import {
  Breaches,
  NO_BREACHES,
  Restored,
  buildContent,
  entryProblems,
  readBreaches,
  toEntry,
} from './entry-codec';
import { SearchFilter, byName, searchEntries } from './search';
import { NO_FILTERS, VaultFilters, applyFilters, foldersOf, tagsOf } from './vault-filters';

export type { SearchFilter } from './search';
export type VaultView = 'loading' | 'error' | 'empty' | 'no-results' | 'filtered-out' | 'list';

/** Pausa di scrittura prima di aggiornare i risultati. */
export const SEARCH_DEBOUNCE_MS = 300;

/** Quante voci il server accetta in una sola importazione. */
const IMPORT_BATCH = 2000;

export type ImportedEntry = PasswordInput & Restored;

export interface ImportPlan {
  nuove: ImportedEntry[];
  aggiornate: { id: number; input: PasswordInput }[];
}

interface Outcome {
  items: PasswordDto[] | null;
  error: string | null;
}

/**
 * Unico punto da cui i componenti leggono e modificano le password.
 *
 * Il server conserva solo blocchi cifrati: qui si scaricano, si decifrano, si cercano e si
 * ordinano; prima di salvare si cifrano di nuovo.
 */
@Injectable()
export class VaultService {
  private readonly api = inject(PasswordApi);
  private readonly cipher = inject(EntryCipher);
  private readonly preferences = inject(EncryptedPreferences);

  // Testo digitato (con pausa o subito) e filtro scelto.
  private readonly typed$ = new Subject<{ term: string; immediate: boolean }>();
  private readonly filter$ = new BehaviorSubject<SearchFilter>('tutto');
  private readonly reload$ = new Subject<void>();
  private readonly request = signal<{ term: string; filter: SearchFilter }>({
    term: '',
    filter: 'tutto',
  });

  /** Testo nel campo di ricerca, aggiornato a ogni tasto. */
  readonly query = signal('');
  readonly filter = signal<SearchFilter>('tutto');

  /** Tutto il vault decifrato, ordinato per nome. */
  private readonly all = signal<PasswordDto[]>([]);
  private readonly loaded = signal(false);
  /** Tutte le voci, qualunque siano ricerca e filtri: servono ai numeri in cima alla pagina. */
  readonly entries = this.all.asReadonly();

  /** Risultati mostrati e testo a cui si riferiscono (può essere indietro rispetto a `query`). */
  readonly items = computed(() => {
    const { term, filter } = this.request();
    return searchEntries(this.all(), term, filter);
  });
  readonly term = computed(() => this.request().term);

  readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  /** Una richiesta è in corso mentre l'elenco precedente è ancora a schermo. */
  readonly busy = signal(false);
  readonly errorMessage = signal<string | null>(null);
  /** Numero di password nel vault; null finché non è stato caricato. */
  readonly total = computed(() => (this.loaded() ? this.all().length : null));

  /** Preferite, cartella ed etichetta: si sommano alla ricerca. */
  readonly filters = signal<VaultFilters>(NO_FILTERS);
  readonly shown = computed(() => applyFilters(this.items(), this.filters()));
  readonly folders = computed(() => foldersOf(this.all()));
  readonly tags = computed(() => tagsOf(this.all()));
  readonly favorites = computed(() => this.all().some((item) => item.preferita));

  readonly view = computed<VaultView>(() => {
    switch (this.status()) {
      case 'loading':
        return 'loading';
      case 'error':
        return 'error';
      default:
        if (this.shown().length > 0) {
          return 'list';
        }
        if (this.items().length > 0) {
          return 'filtered-out';
        }
        return this.term() === '' ? 'empty' : 'no-results';
    }
  });

  constructor() {
    // Testo: dopo 300 ms di pausa, tranne quando lo si svuota (subito). Spazi ai bordi ignorati.
    const term$ = this.typed$.pipe(
      debounce(({ immediate }) => (immediate ? of(0) : timer(SEARCH_DEBOUNCE_MS))),
      map(({ term }) => term.trim()),
      startWith(''),
      distinctUntilChanged(),
    );
    combineLatest([term$, this.filter$])
      .pipe(takeUntilDestroyed())
      .subscribe(([term, filter]) => this.request.set({ term, filter }));

    this.reload$
      .pipe(
        startWith(undefined),
        tap(() => this.begin()),
        // switchMap annulla la richiesta in corso quando ne parte una nuova.
        switchMap(() =>
          this.listAll().pipe(
            map((items): Outcome => ({ items, error: null })),
            catchError((error: unknown) =>
              of<Outcome>({
                items: null,
                error: errorMessage(error, 'Non riusciamo a caricare le tue password.'),
              }),
            ),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((outcome) => this.apply(outcome));
  }

  // ---------------------------------------------------------------- ricerca

  setQuery(text: string): void {
    this.query.set(text);
    this.typed$.next({ term: text, immediate: false });
  }

  clearQuery(): void {
    this.query.set('');
    this.typed$.next({ term: '', immediate: true });
  }

  setFilter(filter: SearchFilter): void {
    this.filter.set(filter);
    this.filter$.next(filter);
  }

  /** Rilegge il vault (dopo una modifica o con "Riprova"). */
  reload(): void {
    this.reload$.next();
  }

  // ---------------------------------------------------------------- modifiche

  // Dopo il salvataggio la riga si aggiorna subito con ciò che è stato salvato; l'elenco viene poi
  // riletto per riallinearsi con gli altri dispositivi.

  create(input: PasswordInput): Observable<PasswordDto> {
    return task(async () => {
      const entry = await this.sealNew(input);
      const voce = await firstValueFrom(this.api.create({ uid: entry.uid, dati: entry.dati }));
      const created = toEntry(voce, entry.content, NO_BREACHES);
      this.all.update((list) => [...list, created].sort(byName));
      this.reload();
      return created;
    });
  }

  update(id: number, input: PasswordInput): Observable<PasswordDto> {
    return task(async () => {
      check(input);
      const previous = await this.find(id, input.versione);
      const content = buildContent(input, previous);
      const dati = await this.cipher.seal(previous.uid, content);
      try {
        const voce = await firstValueFrom(
          this.api.update(id, { dati, versione: input.versione ?? previous.versione }),
        );
        const updated = toEntry(voce, content, {
          controllateIl: null,
          esiti: previous.violazioni === null ? {} : { [previous.passwordId]: previous.violazioni },
        });
        this.all.update((list) =>
          list.map((item) => (item.id === id ? updated : item)).sort(byName),
        );
        this.reload();
        return updated;
      } catch (error) {
        // Modificata altrove: si rilegge, così riaprendola si parte dalla versione nuova.
        if (errorStatus(error) === 409) {
          this.reload();
        }
        throw error;
      }
    });
  }

  toggleFavorite(item: PasswordDto): Observable<PasswordDto> {
    const { nomePassword, password, link, username, note, versione, preferita } = item;
    return this.update(item.id, {
      nomePassword,
      password,
      link,
      username,
      note,
      versione,
      preferita: !preferita,
    });
  }

  remove(id: number): Observable<void> {
    return this.api.remove(id).pipe(
      tap(() => {
        this.all.update((list) => list.filter((item) => item.id !== id));
        this.reload();
      }),
    );
  }

  history(id: number): Observable<PasswordStoricoDto[]> {
    return task(async () => (await this.find(id)).storico);
  }

  /**
   * Voci nuove e da aggiornare in un'unica operazione: o entrano tutte o nessuna. Solo oltre le
   * 2000 voci (un backup molto grande) si procede a blocchi.
   */
  importEntries(plan: ImportPlan): Observable<{ aggiunte: number; aggiornate: number }> {
    return task(async () => {
      const current = new Map(
        (await firstValueFrom(this.listAll())).map((item) => [item.id, item]),
      );
      const nuove = await Promise.all(
        plan.nuove.map(async (input) => {
          const { uid, dati } = await this.sealNew(input, input);
          return { uid, dati };
        }),
      );
      const aggiornate = await Promise.all(
        plan.aggiornate.map(async ({ id, input }) => {
          check(input);
          const previous = current.get(id);
          if (!previous) {
            throw new UserError('Una password da aggiornare non c’è più: rileggi il file.');
          }
          const dati = await this.cipher.seal(previous.uid, buildContent(input, previous));
          return { id, dati, versione: previous.versione };
        }),
      );
      try {
        const total = aggiornate.length + nuove.length;
        for (let start = 0; start < total; start += IMPORT_BATCH) {
          const end = start + IMPORT_BATCH;
          await firstValueFrom(
            this.api.importBatch({
              aggiornate: aggiornate.slice(start, end),
              nuove: nuove.slice(
                Math.max(0, start - aggiornate.length),
                Math.max(0, end - aggiornate.length),
              ),
            }),
          );
        }
      } finally {
        this.reload();
      }
      return { aggiunte: nuove.length, aggiornate: aggiornate.length };
    });
  }

  // ---------------------------------------------------------------- sicurezza

  /** Tutto il vault, indipendente dalla ricerca in corso: serve all'analisi e all'esportazione. */
  listAll(): Observable<PasswordDto[]> {
    return forkJoin([this.api.list(), this.breaches()]).pipe(
      switchMap(([voci, breaches]) => from(this.cipher.openAll(voci, breaches))),
      map((list) => list.sort(byName)),
    );
  }

  lastBreachCheck(): Observable<{ controllateIl: string | null }> {
    return this.breaches().pipe(map(({ controllateIl }) => ({ controllateIl })));
  }

  saveBreachResults(results: EsitoViolazioniInput[]): Observable<{ controllateIl: string }> {
    return task(async () => {
      const items = await firstValueFrom(this.listAll());
      const byId = new Map(items.map((item) => [item.id, item]));
      // Restano gli esiti delle password ancora in uso; quelli superati spariscono.
      const esiti: Record<string, number> = {};
      for (const item of items) {
        if (item.violazioni !== null) {
          esiti[item.passwordId] = item.violazioni;
        }
      }
      for (const result of results) {
        const item = byId.get(result.id);
        // Cambiata mentre si controllava: l'esito riguarda la password di prima.
        if (item && item.versione === result.versione) {
          esiti[item.passwordId] = result.violazioni;
        }
      }
      const controllateIl = new Date().toISOString();
      await firstValueFrom(this.preferences.write('violazioni', { controllateIl, esiti }));
      this.reload();
      return { controllateIl };
    });
  }

  // ---------------------------------------------------------------- cestino

  trash(): Observable<PasswordDto[]> {
    return forkJoin([this.api.trash(), this.breaches()]).pipe(
      switchMap(([voci, breaches]) => from(this.cipher.openAll(voci, breaches))),
    );
  }

  restore(id: number): Observable<PasswordDto> {
    return task(async () => {
      const voce = await firstValueFrom(this.api.restore(id));
      const restored = await this.cipher.open(voce, await firstValueFrom(this.breaches()));
      this.all.update((list) => [...list, restored].sort(byName));
      this.reload();
      return restored;
    });
  }

  destroy(id: number): Observable<void> {
    return this.api.destroy(id);
  }

  emptyTrash(): Observable<void> {
    return this.api.emptyTrash();
  }

  // ---------------------------------------------------------------- interno

  /** Senza l'esito del controllo il vault si usa lo stesso. */
  private breaches(): Observable<Breaches> {
    return this.preferences.read().pipe(
      catchError(() => of<OpenPreferences>({})),
      map((preferences) => readBreaches(preferences.violazioni)),
    );
  }

  private async sealNew(input: PasswordInput, restored: Restored = {}) {
    check(input);
    const uid = crypto.randomUUID();
    const content = buildContent(input, null, restored);
    return { uid, content, dati: await this.cipher.seal(uid, content) };
  }

  /** La voce da cui parte una modifica; se in memoria ce n'è un'altra versione, si rilegge. */
  private async find(id: number, version?: number): Promise<PasswordDto> {
    let found = this.all().find((item) => item.id === id);
    if (!found || (version !== undefined && found.versione !== version)) {
      found = (await firstValueFrom(this.listAll())).find((item) => item.id === id);
    }
    if (!found) {
      throw new UserError('Questa password non c’è più: forse è stata eliminata altrove.');
    }
    return found;
  }

  private begin(): void {
    this.busy.set(true);
    // Lo scheletro serve solo al primo caricamento o dopo un errore; poi l'elenco resta a schermo.
    if (this.status() === 'error') {
      this.status.set('loading');
    }
  }

  private apply({ items, error }: Outcome): void {
    this.busy.set(false);

    if (items === null) {
      this.status.set('error');
      this.errorMessage.set(error);
      return;
    }

    this.all.set(items);
    this.loaded.set(true);
    this.status.set('ready');
    this.errorMessage.set(null);
  }
}

function check(input: PasswordInput): void {
  const problems = entryProblems(input);
  if (problems.length > 0) {
    throw new UserError(problems.join('. '));
  }
}

/** Operazioni a più passi (cifratura e richieste) esposte come Observable, avviate all'iscrizione. */
function task<T>(action: () => Promise<T>): Observable<T> {
  return defer(() => from(action()));
}
