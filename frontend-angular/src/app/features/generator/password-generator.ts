import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import { PreferencesService } from '../../core/preferences/preferences-service';
import { SecureClipboard } from '../../shared/secure-clipboard';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { IconButton } from '../../shared/ui/icon-button';
import { StrengthBar } from '../../shared/ui/strength-bar';
import {
  CharSet,
  DEFAULT_RULES,
  FAST_GUESSES,
  Rule,
  SLOW_GUESSES,
  crackTime,
  entropyBits,
  generate,
  ruleProblem,
  scoreFromEntropy,
} from './generator';
import { GeneratorHistory } from './generator-history';
import { ruleFor } from './rules';

type Flag = CharSet | 'excludeAmbiguous' | 'capitalize' | 'includeNumber';

/** Opzioni e risultato del generatore. Usato dalla pagina e, in forma compatta, dal pannello. */
@Component({
  selector: 'pp-generator',
  imports: [Button, Icon, IconButton, StrengthBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './password-generator.css',
  // Il generatore può stare dentro il modulo del pannello: Invio qui non deve salvare la password.
  host: { '[class.compact]': 'compact()', '(keydown.enter)': 'blockSubmit($event)' },
  template: `
    <div class="output">
      <code class="value">{{ value() }}</code>
      <button ppIconButton type="button" label="Genera di nuovo" (click)="regenerate()">
        <pp-icon name="refresh" />
      </button>
      <button
        ppIconButton
        type="button"
        label="Copia la password generata"
        [disabled]="value() === ''"
        (click)="copy(value())"
      >
        <pp-icon name="copy" />
      </button>
    </div>

    @if (compact()) {
      <button ppButton type="button" [disabled]="value() === ''" (click)="apply()">
        Usa questa password
      </button>
    }

    @if (problem(); as message) {
      <p class="problem" role="alert">{{ message }}</p>
    } @else {
      <pp-strength-bar [score]="score()" />
      <p class="hint">
        Per indovinarla: {{ slowTime() }} tentando dal sito, {{ fastTime() }} con un database
        rubato.
      </p>
    }

    <fieldset class="presets">
      <legend class="sr-only">Tipo di password</legend>
      @for (preset of presets(); track preset.id) {
        <label class="chip" [class.chip--active]="rule().id === preset.id">
          <input
            class="sr-only"
            type="radio"
            name="generator-preset"
            [checked]="rule().id === preset.id"
            (change)="choose(preset)"
          />
          <span>{{ preset.name }}</span>
        </label>
      }
    </fieldset>

    @if (rule().type === 'passphrase') {
      <label class="range">
        <span
          >Parole: <strong>{{ rule().words }}</strong></span
        >
        <input
          type="range"
          min="3"
          max="12"
          [value]="rule().words"
          (input)="setNumber('words', $event)"
        />
      </label>
      <label class="text">
        <span>Separatore</span>
        <input
          class="pp-input"
          maxlength="3"
          [value]="rule().separator"
          (input)="setText('separator', $event)"
        />
      </label>
      <div class="checks">
        <label
          ><input type="checkbox" [checked]="rule().capitalize" (change)="toggle('capitalize')" />
          Iniziali maiuscole</label
        >
        <label
          ><input
            type="checkbox"
            [checked]="rule().includeNumber"
            (change)="toggle('includeNumber')"
          />
          Aggiungi una cifra</label
        >
      </div>
    } @else {
      <label class="range">
        <span
          >Lunghezza: <strong>{{ rule().length }}</strong></span
        >
        <input
          type="range"
          min="4"
          [max]="rule().type === 'pin' ? 12 : 64"
          [value]="rule().length"
          (input)="setNumber('length', $event)"
        />
      </label>
    }

    @if (rule().type === 'password') {
      <div class="checks">
        @for (set of sets; track set.key) {
          <label
            ><input type="checkbox" [checked]="rule()[set.key]" (change)="toggle(set.key)" />
            {{ set.label }}</label
          >
        }
        <label
          ><input
            type="checkbox"
            [checked]="rule().excludeAmbiguous"
            (change)="toggle('excludeAmbiguous')"
          />
          Evita caratteri simili (l, 1, O, 0)</label
        >
      </div>

      <details class="advanced">
        <summary>Opzioni avanzate</summary>
        <label class="text">
          <span>Simboli ammessi</span>
          <input
            class="pp-input mono"
            maxlength="64"
            spellcheck="false"
            [value]="rule().symbolSet"
            (input)="setText('symbolSet', $event)"
          />
        </label>
        <label class="text">
          <span>Caratteri da escludere</span>
          <input
            class="pp-input mono"
            maxlength="100"
            spellcheck="false"
            [value]="rule().exclude"
            (input)="setText('exclude', $event)"
          />
        </label>
        <fieldset class="minimums">
          <legend>Quantità minima</legend>
          @for (set of sets; track set.key) {
            <label class="text">
              <span>{{ set.label }}</span>
              <input
                class="pp-input"
                type="number"
                min="0"
                max="32"
                [disabled]="!rule()[set.key]"
                [value]="rule().min[set.key]"
                (input)="setMinimum(set.key, $event)"
              />
            </label>
          }
        </fieldset>
      </details>
    }
  `,
})
export class PasswordGenerator implements OnInit {
  private readonly clipboard = inject(SecureClipboard);
  private readonly history = inject(GeneratorHistory);

  readonly compact = input(false);
  /** Il link della voce: se il sito ha un profilo suo, si parte da quello. */
  readonly link = input('');
  /** Profilo da modificare (pagina Regole); senza, si parte da quello adatto. */
  readonly initial = input<Rule | null>(null);
  readonly use = output<string>();
  readonly ruleChange = output<Rule>();

  private readonly preferences = inject(PreferencesService);
  protected readonly presets = computed(() => this.preferences.rules().profiles);
  protected readonly sets: readonly { key: CharSet; label: string }[] = [
    { key: 'lower', label: 'Minuscole' },
    { key: 'upper', label: 'Maiuscole' },
    { key: 'digits', label: 'Cifre' },
    { key: 'symbols', label: 'Simboli' },
  ];

  protected readonly rule = signal<Rule>(DEFAULT_RULES[0]);
  protected readonly value = signal('');
  private words: readonly string[] = [];

  protected readonly problem = computed(() => ruleProblem(this.rule()));
  private readonly bits = computed(() => entropyBits(this.rule()));
  protected readonly score = computed(() => scoreFromEntropy(this.bits()));
  protected readonly slowTime = computed(() => crackTime(this.bits(), SLOW_GUESSES));
  protected readonly fastTime = computed(() => crackTime(this.bits(), FAST_GUESSES));

  ngOnInit(): void {
    this.change(this.initial() ?? ruleFor(this.preferences.rules(), this.link()));
  }

  /** La lista delle parole è grande: si scarica la prima volta che serve. */
  async regenerate(): Promise<void> {
    if (this.rule().type === 'passphrase' && this.words.length === 0) {
      this.value.set('');
      this.words = (await import('./eff-words')).EFF_WORDS;
    }
    // La regola si rilegge qui: può essere cambiata mentre arrivava la lista.
    const rule = this.rule();
    const ready = rule.type !== 'passphrase' || this.words.length > 0;
    this.value.set(ready && !ruleProblem(rule) ? generate(rule, this.words) : '');
  }

  protected choose(preset: Rule): void {
    this.change(preset);
  }

  protected toggle(key: Flag): void {
    this.change({ ...this.rule(), [key]: !this.rule()[key] });
  }

  protected setNumber(key: 'length' | 'words', event: Event): void {
    this.change({ ...this.rule(), [key]: Number((event.target as HTMLInputElement).value) });
  }

  protected setText(key: 'separator' | 'symbolSet' | 'exclude', event: Event): void {
    this.change({ ...this.rule(), [key]: (event.target as HTMLInputElement).value });
  }

  protected setMinimum(key: CharSet, event: Event): void {
    const typed = Math.trunc(Number((event.target as HTMLInputElement).value)) || 0;
    const min = { ...this.rule().min, [key]: Math.min(32, Math.max(0, typed)) };
    this.change({ ...this.rule(), min });
  }

  protected copy(value: string): void {
    if (this.clipboard.copy(value)) {
      this.history.add(value);
    }
  }

  protected apply(): void {
    this.history.add(this.value());
    this.use.emit(this.value());
  }

  protected blockSubmit(event: Event): void {
    if ((event.target as HTMLElement).tagName === 'INPUT') {
      event.preventDefault();
    }
  }

  private change(rule: Rule): void {
    this.rule.set(rule);
    this.ruleChange.emit(rule);
    void this.regenerate();
  }
}
