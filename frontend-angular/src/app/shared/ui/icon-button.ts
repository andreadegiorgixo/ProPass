import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Bottone rotondo con sola icona, 44×44. L'etichetta è obbligatoria: diventa nome accessibile e
 * tooltip. Con `aria-pressed="true"` si colora di viola.
 * Uso: `<button ppIconButton type="button" label="Copia password"><pp-icon name="copy" /></button>`.
 */
@Component({
  selector: 'button[ppIconButton]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.aria-label]': 'label()', '[attr.title]': 'label()' },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: none;
      width: var(--icon-button-size);
      height: var(--icon-button-size);
      padding: 0;
      background: transparent;
      border: 0;
      border-radius: 50%;
      color: var(--color-text);
      cursor: pointer;
      touch-action: manipulation;
      -webkit-tap-highlight-color: transparent;
      transition:
        background-color var(--motion-fast),
        color var(--motion-fast);
    }

    @media (hover: hover) {
      :host(:hover:not(:disabled)) {
        background: var(--color-primary-tint);
        color: var(--color-primary-text-hover);
      }
    }

    :host([aria-pressed='true']) {
      background: var(--color-primary-tint);
      color: var(--color-primary-text);
    }
  `,
  template: `<ng-content />`,
})
export class IconButton {
  readonly label = input.required<string>();
}
