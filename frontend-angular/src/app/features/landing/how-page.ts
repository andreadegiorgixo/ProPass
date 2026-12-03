import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';

import { randomBytes, toBase64, utf8 } from '../../core/crypto/bytes';
import {
  DEFAULT_RULES,
  FAST_GUESSES,
  crackTime,
  entropyBits,
  generate,
} from '../generator/generator';
import { Reveal, prefersStill } from './reveal';

const SENTENCE =
  'La tua password principale non lascia mai il browser. Il server conserva soltanto blocchi che non sa leggere.';

/** "Come funziona": la frase che si accende scorrendo e tre schede impilate con prove dal vivo. */
@Component({
  selector: 'pp-how-page',
  imports: [Reveal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./landing-base.css', './how-page.css'],
  template: `
    <section id="come-funziona" class="section">
      <div class="wrap">
        <p class="eyebrow">Come funziona</p>
        <h1 class="title">Tre passi, e basta</h1>
        <p class="sentence">
          @for (word of words; track $index) {
            <span [class.is-lit]="$index < lit()">{{ word }} </span>
          }
        </p>

        <ol class="steps">
          <li class="step">
            <div ppReveal>
              <span class="number">1</span>
              <h3>Scegli una password principale</h3>
              <p>
                È l'unica da ricordare: almeno 14 caratteri, una frase va benissimo. Ricevi anche
                una chiave di recupero da conservare al sicuro.
              </p>
            </div>
            <div class="demo" aria-hidden="true">
              <p class="label">Password principale</p>
              <p class="typed">
                @for (dot of dots; track dot) {
                  <i [style.animation-delay.ms]="dot * 110"></i>
                }
              </p>
              <p class="key">🔑 Le chiavi nascono qui e qui restano</p>
            </div>
          </li>

          <li class="step step--violet">
            <div ppReveal>
              <span class="number">2</span>
              <h3>Tutto si cifra prima di partire</h3>
              <p>
                Scrivi qualcosa e guarda che cosa arriva al server. È cifratura vera, fatta ora nel
                tuo browser.
              </p>
            </div>
            <div class="demo">
              <label class="label" for="demo-text">Tu scrivi (usa un testo inventato)</label>
              <input
                id="demo-text"
                type="text"
                maxlength="60"
                autocomplete="off"
                spellcheck="false"
                [value]="plain()"
                (input)="encrypt($any($event.target).value)"
              />
              <p class="label">Il server vede</p>
              <p class="cipher" aria-live="off">{{ cipher() }}</p>
            </div>
          </li>

          <li class="step step--lemon">
            <div ppReveal>
              <span class="number">3</span>
              <h3>Password forti con un clic</h3>
              <p>
                Il generatore ne crea una diversa per ogni sito. Tu la copi, senza doverla inventare
                né ricordare.
              </p>
            </div>
            <div class="demo">
              <p class="password" aria-live="polite" [attr.aria-label]="password()">
                @for (char of chars(); track char.key) {
                  <span aria-hidden="true" [style.animation-delay.ms]="char.delay">{{
                    char.value
                  }}</span>
                }
              </p>
              <p class="label">Per provarle tutte servirebbero: {{ time }}</p>
              <button class="btn btn--primary" type="button" (click)="draw()">
                Generane un'altra
              </button>
            </div>
          </li>
        </ol>
      </div>
    </section>
  `,
})
export class HowPage {
  protected readonly words = SENTENCE.split(' ');
  protected readonly dots = Array.from({ length: 14 }, (_, index) => index);
  protected readonly lit = signal(0);
  protected readonly plain = signal('il gatto dorme sul divano');
  protected readonly cipher = signal('…');
  protected readonly password = signal('');
  protected readonly chars = signal<{ key: string; value: string; delay: number }[]>([]);
  protected readonly time = crackTime(entropyBits(DEFAULT_RULES[0]), FAST_GUESSES);
  private key?: Promise<CryptoKey>;
  private round = 0;
  private request = 0;

  constructor() {
    this.draw();
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const update = () => {
        // La frase è in cima alla pagina: parte accennata e si completa nei primi scorrimenti.
        const done = prefersStill() ? 1 : 0.2 + scrollY / 320;
        this.lit.set(Math.round(Math.min(Math.max(done, 0), 1) * this.words.length));
      };
      addEventListener('scroll', update, { passive: true });
      destroy.onDestroy(() => removeEventListener('scroll', update));
      update();
      void this.encrypt(this.plain());
    });
  }

  protected draw(): void {
    const value = generate(DEFAULT_RULES[0]);
    const round = ++this.round;
    this.password.set(value);
    this.chars.set(
      [...value].map((char, index) => ({
        key: `${round}-${index}`,
        value: char,
        delay: index * 25,
      })),
    );
  }

  /** Chiave usa e getta, generata al momento: il testo non esce dalla pagina. */
  protected async encrypt(text: string): Promise<void> {
    this.plain.set(text);
    if (!globalThis.crypto?.subtle) {
      return;
    }
    const request = ++this.request;
    this.key ??= crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt']);
    const iv = randomBytes(12);
    const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await this.key, utf8(text));
    if (request === this.request) {
      this.cipher.set(toBase64(new Uint8Array(sealed)));
    }
  }
}
