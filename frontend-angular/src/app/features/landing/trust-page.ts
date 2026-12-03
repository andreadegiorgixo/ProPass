import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Reveal, prefersStill } from './reveal';

@Component({
  selector: 'pp-trust-page',
  imports: [Reveal, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./landing-base.css', './trust-page.css'],
  template: `
    <section id="sicurezza" class="section dark">
      <div class="wrap">
        <p class="eyebrow">Sicurezza</p>
        <h1 class="title">Quello che non sappiamo <span class="mark">non si può rubare.</span></h1>

        <div class="bento" ppReveal (seen)="count()">
          <article class="tile tile--big">
            <strong>{{ value(256) }}</strong>
            <h3>bit: AES-GCM</h3>
            <p>Ogni voce del tuo vault è cifrata nel browser prima di essere salvata.</p>
          </article>
          <article class="tile tile--lemon">
            <strong>0</strong>
            <h3>password in chiaro sul server</h3>
          </article>
          <article class="tile">
            <strong>{{ value(64) }}</strong>
            <h3>MiB di memoria per Argon2id</h3>
            <p>Rende costoso ogni tentativo di indovinare la tua password.</p>
          </article>
          <article class="tile">
            <strong>{{ value(5) }}</strong>
            <h3>caratteri, e basta</h3>
            <p>
              Per scoprire se una password è finita in una violazione si invia solo l'inizio della
              sua impronta.
            </p>
          </article>
          <article class="tile">
            <strong>{{ value(30) }}</strong>
            <h3>giorni nel cestino</h3>
            <p>Cancellato per sbaglio? Lo ripristini.</p>
          </article>
        </div>

        <ul class="features">
          @for (feature of features; track feature[0]; let i = $index) {
            <li ppReveal [style.--delay]="(i % 3) * 100 + 'ms'">
              <h3>{{ feature[0] }}</h3>
              <p>{{ feature[1] }}</p>
            </li>
          }
        </ul>

        <p class="honest" ppReveal>
          Detto chiaramente: la cifratura di YouPass non ha ancora avuto una revisione indipendente.
          Tieni anche una copia delle password più importanti, e leggi l'<a routerLink="/privacy"
            >informativa sulla privacy</a
          >.
        </p>
      </div>
    </section>
  `,
})
export class TrustPage {
  protected readonly features = [
    [
      'Verifica in due passaggi',
      'Un codice dal telefono oltre alla password, con codici di riserva.',
    ],
    ['Blocco automatico', 'Se ti allontani, YouPass si chiude da solo.'],
    [
      'Dispositivi collegati',
      'Vedi dove il tuo account è aperto e chiudi quello che non riconosci.',
    ],
    ['Analisi delle password', 'Ti segnala quelle deboli, riusate, vecchie o già violate.'],
    ['Registro attività', 'Accessi e modifiche, con data e dispositivo.'],
    ['I dati restano tuoi', 'Li esporti in Excel, CSV o in un backup cifrato quando vuoi.'],
  ];
  private readonly progress = signal(0);

  protected value(target: number): number {
    return Math.round(target * this.progress());
  }

  /** I numeri salgono quando il riquadro compare. */
  protected count(): void {
    if (prefersStill() || typeof requestAnimationFrame === 'undefined') {
      this.progress.set(1);
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const done = Math.min((now - start) / 1100, 1);
      this.progress.set(1 - (1 - done) ** 3);
      if (done < 1) {
        requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
  }
}
