import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { LegalLinks } from '../../shared/ui/legal-links';
import { Logo } from '../../shared/ui/logo';

/**
 * Pagina di accesso e registrazione. A sinistra il pannello viola con il titolo e una fila di
 * puntini che compaiono uno alla volta, come una password digitata (l'unico movimento della
 * pagina, una volta sola). A destra il modulo. Su schermi stretti il pannello si riduce a una
 * striscia col solo logo.
 */
@Component({
  selector: 'pp-auth-layout',
  imports: [RouterOutlet, Logo, LegalLinks],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: grid;
      grid-template-rows: auto 1fr;
      min-height: 100vh;
      min-height: 100dvh;
    }

    .brand {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: var(--space-16);
      padding: var(--space-5) var(--gutter);
      background: var(--color-primary);
      color: var(--color-on-primary);
    }

    .claim {
      display: none;
    }

    .headline {
      max-width: 10em;
      font-size: var(--text-display);
      font-weight: var(--weight-title);
      letter-spacing: var(--tracking-display);
      line-height: var(--leading-display);
      text-wrap: balance;
    }

    .dots {
      display: flex;
      gap: 0.625rem;
      margin-top: var(--space-8);
    }

    .dot {
      width: 1rem;
      height: 1rem;
      background: var(--color-on-primary-muted);
      border-radius: 50%;
      animation: type-in 0.3s var(--ease-out) both;
      animation-delay: calc(0.5s + var(--i) * 0.11s);
    }

    /* L'ultimo puntino è limone: la password è completa. */
    .dot:last-child {
      background: var(--color-accent);
    }

    @keyframes type-in {
      from {
        opacity: 0;
        transform: scale(0.3);
      }
    }

    main {
      display: flex;
      padding: var(--space-10) var(--gutter) var(--space-12);
      outline: none;
    }

    .panel {
      width: 100%;
      max-width: 26rem;
      margin: 0 auto;
    }

    .legal {
      margin-top: var(--space-12);
    }

    @media (min-width: 56rem) {
      :host {
        grid-template-columns: minmax(0, 11fr) minmax(0, 9fr);
        grid-template-rows: none;
      }

      .brand {
        padding: var(--space-12);
      }

      .claim {
        display: block;
      }

      main {
        align-items: center;
        padding: var(--space-12);
      }
    }
  `,
  template: `
    <header class="brand">
      <pp-logo [inverse]="true" />
      <div class="claim">
        <p class="headline">Tutte le tue password, in un posto solo.</p>
        <div class="dots" aria-hidden="true">
          @for (n of dots; track n) {
            <span class="dot" [style.--i]="n"></span>
          }
        </div>
      </div>
    </header>
    <main id="main" tabindex="-1">
      <div class="panel">
        <router-outlet />
        <pp-legal-links class="legal" />
      </div>
    </main>
  `,
})
export class AuthLayout {
  protected readonly dots = Array.from({ length: 10 }, (_, index) => index);
}
