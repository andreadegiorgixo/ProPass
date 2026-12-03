import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { Icon } from '../../shared/ui/icon';
import { VaultFilters } from './vault-filters';
import { VaultService } from './vault-service';

/** Preferite, cartella ed etichetta. Compare solo se c'è qualcosa da filtrare. */
@Component({
  selector: 'pp-vault-filter-bar',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-3);
      padding-bottom: var(--space-4);
    }

    .chip,
    select {
      min-height: var(--icon-button-size);
      border: 1.5px solid var(--color-border-control);
      border-radius: var(--radius-pill);
      background: var(--color-bg);
      font-weight: var(--weight-medium);
    }

    .chip {
      display: inline-flex;
      align-items: center;
      gap: var(--space-2);
      padding: 0 var(--space-4);
    }

    .chip[aria-pressed='true'] {
      background: var(--color-primary);
      border-color: var(--color-primary);
      color: var(--color-on-primary);
    }

    select {
      max-width: 100%;
      padding: 0 var(--space-3);
    }
  `,
  template: `
    @if (visible()) {
      <div class="bar" role="group" aria-label="Filtri">
        <button
          class="chip"
          type="button"
          [attr.aria-pressed]="vault.filters().favoritesOnly"
          (click)="patch({ favoritesOnly: !vault.filters().favoritesOnly })"
        >
          <pp-icon name="star" [size]="16" />
          Solo preferite
        </button>
        @if (vault.folders().length > 0) {
          <select aria-label="Cartella" #folder (change)="patch({ folder: folder.value })">
            <option value="" [selected]="vault.filters().folder === ''">Tutte le cartelle</option>
            @for (name of vault.folders(); track name) {
              <option [value]="name" [selected]="vault.filters().folder === name">
                {{ name }}
              </option>
            }
          </select>
        }
        @if (vault.tags().length > 0) {
          <select aria-label="Etichetta" #tag (change)="patch({ tag: tag.value })">
            <option value="" [selected]="vault.filters().tag === ''">Tutte le etichette</option>
            @for (name of vault.tags(); track name) {
              <option [value]="name" [selected]="vault.filters().tag === name">{{ name }}</option>
            }
          </select>
        }
      </div>
    }
  `,
})
export class VaultFilterBar {
  protected readonly vault = inject(VaultService);

  protected readonly visible = computed(() => {
    const { favoritesOnly, folder, tag } = this.vault.filters();
    // Con un filtro acceso la barra resta, anche se l'ultima voce che lo giustificava è sparita.
    return (
      favoritesOnly ||
      folder !== '' ||
      tag !== '' ||
      this.vault.favorites() ||
      this.vault.folders().length > 0 ||
      this.vault.tags().length > 0
    );
  });

  protected patch(change: Partial<VaultFilters>): void {
    this.vault.filters.update((filters) => ({ ...filters, ...change }));
  }
}
