import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { SessionService } from '../../core/session/session-service';
import { LegalLinks } from '../../shared/ui/legal-links';
import { Logo } from '../../shared/ui/logo';

/** Cornice del sito di presentazione: ogni voce del menu è una pagina a sé. */
@Component({
  selector: 'pp-landing-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, Logo, LegalLinks],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./landing-base.css', './landing-layout.css'],
  template: `
    <header class="nav" [class.is-scrolled]="scrolled()">
      <span
        class="progress"
        aria-hidden="true"
        [style.transform]="'scaleX(' + progress() + ')'"
      ></span>
      <div class="wrap bar">
        <a routerLink="/" aria-label="YouPass, home"><pp-logo /></a>
        <nav class="links" [class.is-open]="menu()" aria-label="Pagine del sito">
          @for (link of links; track link.path) {
            <a
              [routerLink]="link.path"
              routerLinkActive="is-active"
              ariaCurrentWhenActive="page"
              [routerLinkActiveOptions]="{ exact: true }"
              (click)="menu.set(false)"
              >{{ link.label }}</a
            >
          }
        </nav>
        <div class="actions">
          @if (session.isAuthenticated()) {
            <a class="btn btn--primary" routerLink="/vault">Apri YouPass</a>
          } @else {
            <a class="signin" routerLink="/login">Accedi</a>
            <a class="btn btn--primary request" routerLink="/login">Richiedi l'accesso</a>
          }
          <button
            class="burger"
            type="button"
            [attr.aria-expanded]="menu()"
            aria-label="Menu"
            (click)="menu.set(!menu())"
          >
            <span></span><span></span>
          </button>
        </div>
      </div>
    </header>

    <main>
      <router-outlet (activate)="opened()" />
    </main>

    <section class="wrap">
      <div class="final">
        <h2 class="title">Una password da ricordare. Le altre al sicuro.</h2>
        <a class="btn btn--accent" [routerLink]="session.isAuthenticated() ? '/vault' : '/login'">
          {{ session.isAuthenticated() ? 'Apri YouPass' : "Richiedi l'accesso" }}
        </a>
      </div>
    </section>

    <footer>
      <div class="wrap foot">
        <div class="brand">
          <pp-logo />
          <p>Tutte le tue password, in un posto solo.</p>
        </div>
        <nav aria-label="Pagine, in fondo">
          <h2>Pagine</h2>
          @for (link of links; track link.path) {
            <a [routerLink]="link.path">{{ link.label }}</a>
          }
        </nav>
        <div>
          <h2>Chi c'è dietro</h2>
          <p>Un progetto di Andrea De Giorgio.</p>
          <a
            class="btn btn--primary"
            href="https://www.andreadegiorgio.io/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Portfolio ↗
          </a>
        </div>
      </div>
      <div class="wrap legal"><pp-legal-links /></div>
    </footer>
  `,
})
export class LandingLayout {
  protected readonly session = inject(SessionService);
  protected readonly links = [
    { path: '/', label: 'Home' },
    { path: '/chi-siamo', label: 'Chi siamo' },
    { path: '/come-funziona', label: 'Come funziona' },
    { path: '/protezione', label: 'Sicurezza' },
    { path: '/faq', label: 'FAQ' },
  ];
  protected readonly scrolled = signal(false);
  protected readonly progress = signal(0);
  protected readonly menu = signal(false);

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const update = () => {
        const max = document.documentElement.scrollHeight - innerHeight;
        this.scrolled.set(scrollY > 8);
        this.progress.set(max > 0 ? Math.min(scrollY / max, 1) : 0);
      };
      addEventListener('scroll', update, { passive: true });
      destroy.onDestroy(() => removeEventListener('scroll', update));
      update();
    });
  }

  /** Ogni pagina nuova si apre dall'alto. */
  protected opened(): void {
    this.menu.set(false);
    if (typeof scrollTo === 'function') {
      scrollTo({ top: 0, behavior: 'instant' });
    }
  }
}
