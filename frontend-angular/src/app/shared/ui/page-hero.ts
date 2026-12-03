import { ChangeDetectionStrategy, Component, ElementRef, input, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Intestazione di pagina: titolo a sinistra, percorso a destra, una riga sotto e le azioni. */
@Component({
  selector: 'pp-page-hero',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: block;
      padding-top: var(--space-8);
    }

    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-2) var(--space-6);
    }

    .title {
      min-width: 0;
      font-size: var(--text-page);
      overflow-wrap: anywhere;
      outline: none;
    }

    .crumbs {
      display: flex;
      gap: var(--space-2);
      color: var(--color-text-muted);
    }

    .crumbs a {
      color: var(--color-text);
      text-decoration: none;
    }

    @media (hover: hover) {
      .crumbs a:hover {
        color: var(--color-primary-text);
      }
    }

    .subtitle {
      min-height: 1.5rem;
      margin-top: var(--space-2);
      color: var(--color-text-muted);
      overflow-wrap: anywhere;
    }

    ::ng-deep .hero-actions {
      margin-top: var(--space-5);
    }
  `,
  template: `
    <div class="pp-wrap">
      <div class="head">
        <h1 #heading class="title" tabindex="-1">{{ title() }}</h1>
        <nav class="crumbs" aria-label="Percorso">
          <a routerLink="/vault">Home</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{{ crumb() || title() }}</span>
        </nav>
      </div>
      <!-- Altezza riservata: un testo che compare dopo non sposta ciò che sta sotto. -->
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
  /** Nome breve nel percorso, se diverso dal titolo. */
  readonly crumb = input('');

  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  focusTitle(): void {
    this.heading().nativeElement.focus();
  }
}
