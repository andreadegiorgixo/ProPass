import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'pp-legal-links',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2) var(--space-5);
      font-size: var(--text-14);
    }

    a {
      color: var(--color-text-muted);
    }
  `,
  template: `
    <a routerLink="/privacy">Privacy</a>
    <a routerLink="/termini">Termini di servizio</a>
  `,
})
export class LegalLinks {}
