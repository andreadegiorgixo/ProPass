import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';

import { INITIAL_RULES, Rules, readRules } from '../../features/generator/rules';
import { SecureClipboard } from '../../shared/secure-clipboard';
import { PreferenceKind } from '../api/preferences-api';
import { EncryptedPreferences } from './encrypted-preferences';
import { DEFAULT_SETTINGS, Settings, readSettings } from './settings';

/** Impostazioni e regole dell'account: lette all'ingresso, applicate subito, salvate cifrate. */
@Injectable({ providedIn: 'root' })
export class PreferencesService {
  private readonly api = inject(EncryptedPreferences);
  private readonly clipboard = inject(SecureClipboard);
  private readonly root = inject(DOCUMENT).documentElement;

  readonly settings = signal<Settings>(DEFAULT_SETTINGS);
  readonly rules = signal<Rules>(INITIAL_RULES);

  constructor() {
    effect(() => this.apply(this.settings()));
  }

  load(): void {
    this.api.read().subscribe({
      next: (stored) => {
        this.settings.set(readSettings(stored?.impostazioni));
        this.rules.set(readRules(stored?.regole));
      },
      // Senza risposta restano i predefiniti: l'app funziona comunque.
      error: () => undefined,
    });
  }

  /** All'uscita: la pagina di accesso torna com'è per tutti. */
  reset(): void {
    this.settings.set(DEFAULT_SETTINGS);
    this.rules.set(INITIAL_RULES);
  }

  saveSettings(next: Settings): Observable<void> {
    return this.save('impostazioni', this.settings, next);
  }

  saveRules(next: Rules): Observable<void> {
    return this.save('regole', this.rules, next);
  }

  /** Si vede subito; se il server rifiuta si torna indietro. */
  private save<T extends object>(
    kind: PreferenceKind,
    target: { (): T; set(value: T): void },
    next: T,
  ): Observable<void> {
    const previous = target();
    target.set(next);
    return this.api.write(kind, next).pipe(
      catchError((error: unknown) => {
        if (target() === next) {
          target.set(previous);
        }
        return throwError(() => error);
      }),
    );
  }

  private apply(settings: Settings): void {
    const data = this.root.dataset;
    data['theme'] = settings.theme;
    data['accent'] = settings.accent;
    data['density'] = settings.density;
    data['radius'] = settings.radius;
    data['motion'] = settings.reduceMotion ? 'reduce' : 'full';
    data['passwordFont'] = settings.passwordFont;
    data['colorize'] = settings.colorize ? 'on' : 'off';
    this.root.style.fontSize = settings.textScale === 100 ? '' : `${settings.textScale}%`;
    this.clipboard.seconds.set(settings.clipboardSeconds);
  }
}
