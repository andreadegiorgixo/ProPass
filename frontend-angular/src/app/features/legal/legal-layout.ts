import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { LegalLinks } from '../../shared/ui/legal-links';
import { Logo } from '../../shared/ui/logo';

/** Cornice di informativa e termini: testata viola col logo, testo in una colonna leggibile. */
@Component({
  selector: 'pp-legal-layout',
  imports: [RouterLink, Logo, LegalLinks],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './legal-layout.css',
  template: `
    <header class="bar">
      <a routerLink="/" aria-label="YouPass, vai alla pagina iniziale"><pp-logo [inverse]="true" /></a>
    </header>
    <main id="main" tabindex="-1">
      <h1 class="title">{{ title() }}</h1>
      <p class="version">Versione del 3 dicembre 2026</p>
      <ng-content />
      <pp-legal-links class="links" />
    </main>
  `,
  host: { '[attr.title]': 'null' },
})
export class LegalLayout {
  readonly title = input.required<string>();
}
