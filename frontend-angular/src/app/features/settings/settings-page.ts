import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { errorMessage } from '../../core/api/api-error';
import { PreferencesService } from '../../core/preferences/preferences-service';
import {
  ACCENTS,
  CLIPBOARD_RANGE,
  DEFAULT_SETTINGS,
  LOCK_RANGE,
  Settings,
  clamp,
} from '../../core/preferences/settings';
import { Button } from '../../shared/ui/button';
import { LegalLinks } from '../../shared/ui/legal-links';
import { PageHero } from '../../shared/ui/page-hero';
import { ToastService } from '../../shared/ui/toast';

interface Choice {
  key: 'theme' | 'density' | 'textScale' | 'radius' | 'passwordFont';
  label: string;
  options: readonly { value: string | number; label: string }[];
}

@Component({
  selector: 'pp-settings-page',
  imports: [Button, PageHero, LegalLinks],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './settings-page.css',
  template: `
    <pp-page-hero
      title="Impostazioni"
      subtitle="Valgono per il tuo account, su ogni dispositivo."
    />

    <div class="pp-wrap body">
      <section class="pp-card" aria-labelledby="look-title">
        <h2 id="look-title" class="title">Aspetto</h2>

        @for (choice of choices; track choice.key) {
          <fieldset>
            <legend>{{ choice.label }}</legend>
            <div class="options">
              @for (option of choice.options; track option.value) {
                <label class="chip" [class.chip--active]="settings()[choice.key] === option.value">
                  <input
                    class="sr-only"
                    type="radio"
                    [name]="choice.key"
                    [checked]="settings()[choice.key] === option.value"
                    (change)="patch(choice.key, option.value)"
                  />
                  {{ option.label }}
                </label>
              }
            </div>
          </fieldset>
        }

        <fieldset>
          <legend>Colore principale</legend>
          <div class="options">
            @for (accent of accents; track accent.id) {
              <label class="chip" [class.chip--active]="settings().accent === accent.id">
                <input
                  class="sr-only"
                  type="radio"
                  name="accent"
                  [checked]="settings().accent === accent.id"
                  (change)="patch('accent', accent.id)"
                />
                <span class="swatch" [attr.data-swatch]="accent.id" aria-hidden="true"></span>
                {{ accent.label }}
              </label>
            }
          </div>
        </fieldset>

        <label class="check">
          <input
            type="checkbox"
            [checked]="settings().colorize"
            (change)="patch('colorize', !settings().colorize)"
          />
          Colora cifre e simboli nelle password mostrate
        </label>
        <label class="check">
          <input
            type="checkbox"
            [checked]="settings().reduceMotion"
            (change)="patch('reduceMotion', !settings().reduceMotion)"
          />
          Riduci le animazioni
        </label>
      </section>

      <section class="pp-card" aria-labelledby="safety-title">
        <h2 id="safety-title" class="title">Appunti</h2>
        <label class="field">
          <span>Secondi prima di svuotare gli appunti dopo una copia</span>
          <input
            #seconds
            class="pp-input"
            type="number"
            [min]="range.min"
            [max]="range.max"
            [value]="settings().clipboardSeconds"
            (change)="setSeconds(seconds)"
          />
        </label>
      </section>

      <section class="pp-card" aria-labelledby="lock-title">
        <h2 id="lock-title" class="title">Blocco automatico</h2>
        <label class="field">
          <span>Minuti di inattività prima di bloccare ProPass</span>
          <input
            #minutes
            class="pp-input"
            type="number"
            [min]="lockRange.min"
            [max]="lockRange.max"
            [value]="settings().autoLockMinutes"
            (change)="setMinutes(minutes)"
          />
        </label>
      </section>

      <button ppButton class="restore" variant="secondary" type="button" (click)="restore()">
        Ripristina le impostazioni iniziali
      </button>
      <pp-legal-links />
    </div>
  `,
})
export class SettingsPage {
  private readonly preferences = inject(PreferencesService);
  private readonly toast = inject(ToastService);

  protected readonly settings = this.preferences.settings;
  protected readonly accents = ACCENTS;
  protected readonly range = CLIPBOARD_RANGE;
  protected readonly lockRange = LOCK_RANGE;
  protected readonly choices: readonly Choice[] = [
    {
      key: 'theme',
      label: 'Tema',
      options: [
        { value: 'light', label: 'Chiaro' },
        { value: 'dark', label: 'Scuro' },
        { value: 'system', label: 'Come il sistema' },
      ],
    },
    {
      key: 'density',
      label: 'Densità',
      options: [
        { value: 'comfortable', label: 'Comoda' },
        { value: 'compact', label: 'Compatta' },
      ],
    },
    {
      key: 'textScale',
      label: 'Dimensione del testo',
      options: [90, 100, 110, 125].map((value) => ({ value, label: `${value}%` })),
    },
    {
      key: 'radius',
      label: 'Angoli',
      options: [
        { value: 'square', label: 'Squadrati' },
        { value: 'standard', label: 'Standard' },
        { value: 'round', label: 'Rotondi' },
      ],
    },
    {
      key: 'passwordFont',
      label: 'Caratteri delle password',
      options: [
        { value: 'mono', label: 'A spaziatura fissa' },
        { value: 'standard', label: 'Come il testo' },
      ],
    },
  ];

  protected patch(key: keyof Settings, value: unknown): void {
    this.save({ ...this.settings(), [key]: value });
  }

  protected setSeconds(input: HTMLInputElement): void {
    const typed = input.value === '' ? NaN : Number(input.value);
    const seconds = clamp(typed, this.range.min, this.range.max, this.settings().clipboardSeconds);
    input.value = String(seconds);
    this.save({ ...this.settings(), clipboardSeconds: seconds });
  }

  protected setMinutes(input: HTMLInputElement): void {
    const typed = input.value === '' ? NaN : Number(input.value);
    const { min, max } = this.lockRange;
    const minutes = clamp(typed, min, max, this.settings().autoLockMinutes);
    input.value = String(minutes);
    this.save({ ...this.settings(), autoLockMinutes: minutes });
  }

  protected restore(): void {
    this.save(DEFAULT_SETTINGS);
  }

  private save(settings: Settings): void {
    this.preferences.saveSettings(settings).subscribe({
      error: (error: unknown) =>
        this.toast.error(errorMessage(error, 'Non è stato possibile salvare le impostazioni.')),
    });
  }
}
