import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';

import { prefersStill } from './reveal';

/** Voci inventate, solo per la dimostrazione. */
const ROWS = [
  {
    name: 'Banca Esempio',
    user: 'giulia.rossi',
    secret: 'v7#Qm2!pL9xT',
    state: 'Ottima',
    weak: false,
  },
  {
    name: 'Posta di casa',
    user: 'famiglia@example.com',
    secret: 'Limone-Treno-Nuvola-42',
    state: 'Ottima',
    weak: false,
  },
  { name: 'Film la sera', user: 'divano_club', secret: 'popcorn123', state: 'Debole', weak: true },
  {
    name: 'Negozio online',
    user: 'acquisti@example.com',
    secret: 'H4!rn8Zq_wK3',
    state: 'Robusta',
    weak: false,
  },
];

/** La finestra del vault in home: si cerca e si scopre una password, come nell'app. */
@Component({
  selector: 'pp-home-vault',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './home-vault.css',
  host: { '[style.--tilt]': 'tilt()' },
  template: `
    <div class="window">
      <div class="side" aria-hidden="true">
        <b>YouPass</b>
        <span class="on">Password</span>
        <span>Panoramica</span>
        <span>Generatore</span>
        <span>Sicurezza</span>
      </div>
      <div class="main">
        <div class="head">
          <p>Le tue password</p>
          <small>Prova: cerca o premi "Mostra"</small>
        </div>
        <input
          type="search"
          aria-label="Cerca tra le voci di esempio"
          placeholder="Cerca per nome o username"
          autocomplete="off"
          [value]="query()"
          (input)="query.set($any($event.target).value)"
        />
        <ul>
          @for (row of rows(); track row.name; let i = $index) {
            <li [style.animation-delay.ms]="500 + i * 110">
              <i aria-hidden="true">{{ row.name[0] }}</i>
              <span class="who"
                ><strong>{{ row.name }}</strong
                ><small>{{ row.user }}</small></span
              >
              <code>{{ shown() === row.name ? row.secret : '••••••••••' }}</code>
              <em [class.weak]="row.weak">{{ row.state }}</em>
              <button
                type="button"
                [attr.aria-pressed]="shown() === row.name"
                (click)="toggle(row.name)"
              >
                {{ shown() === row.name ? 'Nascondi' : 'Mostra' }}
              </button>
            </li>
          } @empty {
            <li class="none">Nessuna voce con questo nome.</li>
          }
        </ul>
      </div>
    </div>
    <p class="chip chip--left" aria-hidden="true">🔒 Cifrata prima di partire</p>
    <p class="chip chip--right" aria-hidden="true">1 password da rivedere</p>
  `,
})
export class HomeVault {
  protected readonly query = signal('');
  protected readonly shown = signal('');
  protected readonly tilt = signal(1);
  protected readonly rows = computed(() => {
    const text = this.query().trim().toLowerCase();
    return ROWS.filter((row) => `${row.name} ${row.user}`.toLowerCase().includes(text));
  });

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      // La finestra parte inclinata e si raddrizza scorrendo.
      const update = () => this.tilt.set(prefersStill() ? 0 : Math.max(0, 1 - scrollY / 300));
      addEventListener('scroll', update, { passive: true });
      destroy.onDestroy(() => removeEventListener('scroll', update));
      update();
    });
  }

  protected toggle(name: string): void {
    this.shown.update((current) => (current === name ? '' : name));
  }
}
