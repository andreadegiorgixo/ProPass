import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { SessionService } from '../../core/session/session-service';
import { HomeVault } from './home-vault';
import { Reveal } from './reveal';

/** Voci inventate che scorrono nella pagina: nessun marchio vero. */
const ENTRIES = [
  ['Banca Esempio', 'giulia.rossi'],
  ['Posta di casa', 'famiglia@example.com'],
  ['Film la sera', 'divano_club'],
  ['Wi-Fi ufficio', 'rete-ospiti'],
  ['Negozio online', 'acquisti@example.com'],
  ['Università', 's1234567'],
  ['Palestra', 'mattina.presto'],
  ['Foto in cloud', 'ricordi@example.com'],
];

@Component({
  selector: 'pp-home-page',
  imports: [RouterLink, HomeVault, Reveal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./landing-base.css', './home-page.css'],
  template: `
    <section class="hero">
      <div class="wrap">
        <p class="pill">Gestore di password cifrato nel tuo browser</p>
        <h1>
          <span class="line">Tutte le tue password,</span>
          <span class="line"><span class="swipe">in un posto solo.</span></span>
        </h1>
        <p class="sub">
          Tu ne ricordi una. YouPass custodisce tutte le altre, e nemmeno noi possiamo leggerle.
        </p>
        <div class="cta">
          <a class="btn btn--accent" [routerLink]="session.isAuthenticated() ? '/vault' : '/login'">
            {{ session.isAuthenticated() ? 'Apri YouPass' : "Richiedi l'accesso" }}
          </a>
          <a class="btn btn--ghost" routerLink="/come-funziona">Guarda come funziona</a>
        </div>
      </div>
    </section>
    <div class="wrap stage"><pp-home-vault /></div>

    <section class="section everything">
      <div class="wrap" ppReveal>
        <h2 class="title">Un posto per <span class="mark">ogni accesso</span></h2>
        <p class="lead">
          La banca, la posta, il Wi-Fi dell'ufficio. Ognuno con la sua password, diversa e forte.
        </p>
      </div>
      <div class="belt" aria-hidden="true">
        <div class="track">
          @for (copy of [0, 1]; track copy) {
            @for (entry of entries; track entry[0]; let i = $index) {
              <article [class]="'card card--' + (i % 4)">
                <b>{{ entry[0][0] }}</b>
                <strong>{{ entry[0] }}</strong>
                <small>{{ entry[1] }}</small>
                <code>••••••••••••</code>
              </article>
            }
          }
        </div>
      </div>
    </section>

    <section class="wrap doors">
      @for (door of doors; track door.path; let i = $index) {
        <a
          [class]="'door door--' + i"
          [routerLink]="door.path"
          ppReveal
          [style.--delay]="i * 120 + 'ms'"
        >
          <small>{{ door.label }}</small>
          <h3>{{ door.title }}</h3>
          <p>{{ door.text }}</p>
          <span aria-hidden="true">→</span>
        </a>
      }
    </section>
  `,
})
export class HomePage {
  protected readonly session = inject(SessionService);
  protected readonly entries = ENTRIES;
  protected readonly doors = [
    {
      path: '/come-funziona',
      label: 'Come funziona',
      title: 'Tre passi, e basta',
      text: 'Prova la cifratura e il generatore direttamente nella pagina.',
    },
    {
      path: '/protezione',
      label: 'Sicurezza',
      title: 'Quello che non sappiamo non si ruba',
      text: 'Che cosa viene cifrato, come, e che cosa ancora no.',
    },
    {
      path: '/faq',
      label: 'FAQ',
      title: 'Hai un dubbio?',
      text: 'Password dimenticata, importazione, uscita: le risposte.',
    },
  ];
}
