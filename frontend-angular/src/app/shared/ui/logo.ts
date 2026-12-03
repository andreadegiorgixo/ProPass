import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { Mark } from './mark';

/**
 * Logo: simbolo seguito dalla scritta. Il colore è `currentColor`: viola di default, bianco
 * con `inverse`. Sotto i 480px, con `compact`, resta solo il simbolo.
 */
@Component({
  selector: 'pp-logo',
  imports: [Mark],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.inverse]': 'inverse()', '[class.compact]': 'compact()' },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 0.625rem;
      color: var(--color-primary);
      font-size: 1.375rem;
      font-weight: var(--weight-logo);
      letter-spacing: var(--tracking-display);
      line-height: 1;
    }

    :host(.inverse) {
      color: var(--color-on-primary);
    }

    @media (max-width: 29.99rem) {
      :host(.compact) .name {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
    }
  `,
  template: `
    <pp-mark />
    <span class="name">YouPass</span>
  `,
})
export class Logo {
  readonly inverse = input(false);
  readonly compact = input(false);
}
