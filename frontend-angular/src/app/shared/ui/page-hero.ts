import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Testata viola di pagina: continua il viola della barra, titolo grande e una riga sotto. */
@Component({
  selector: 'pp-page-hero',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: block;
      padding: var(--space-4) 0 var(--space-8);
      background: var(--color-primary);
      color: var(--color-on-primary);
    }

    .title {
      font-size: var(--text-display);
      letter-spacing: var(--tracking-display);
      line-height: var(--leading-display);
      overflow-wrap: anywhere;
    }

    .subtitle {
      min-height: 1.5rem;
      margin-top: var(--space-3);
      color: var(--color-on-primary-muted);
      font-size: var(--text-18);
    }

    ::ng-deep .hero-actions {
      margin-top: var(--space-5);
    }
  `,
  template: `
    <div class="pp-wrap">
      <h1 class="title">{{ title() }}</h1>
      <p class="subtitle">{{ subtitle() }}</p>
      <ng-content />
    </div>
  `,
  // `title` è l'input del componente: senza questo finirebbe anche come tooltip sull'host.
  host: { '[attr.title]': 'null' },
})
export class PageHero {
  readonly title = input.required<string>();
  readonly subtitle = input('');
}
