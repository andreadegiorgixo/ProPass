import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Il simbolo di YouPass: quadrato pieno con una serratura ritagliata al centro.
 * La serratura è un vero ritaglio (fill-rule evenodd): mostra il colore di ciò che sta dietro.
 * Prende `currentColor` e la dimensione dal contenitore (width/height del `pp-mark`).
 */
@Component({
  selector: 'pp-mark',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      width: 2rem;
      height: 2rem;
      line-height: 0;
    }

    svg {
      width: 100%;
      height: 100%;
    }
  `,
  template: `
    <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        fill-rule="evenodd"
        d="M0 8a8 8 0 0 1 8-8h16a8 8 0 0 1 8 8v16a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8zM11.5 15h9a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 9 22.5v-5A2.5 2.5 0 0 1 11.5 15zM11.75 15V12.5a4.25 4.25 0 0 1 8.5 0V15h-2.5v-2.5a1.75 1.75 0 0 0-3.5 0V15zM16 18a1.75 1.75 0 1 0 0 3.5A1.75 1.75 0 0 0 16 18z"
      />
    </svg>
  `,
})
export class Mark {}
