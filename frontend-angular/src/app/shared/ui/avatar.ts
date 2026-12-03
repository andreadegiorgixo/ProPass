import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

import { firstLetter } from '../text';
import { letterTone, normalizeAvatarColor } from './avatar-color';

/**
 * Avatar tondo: la foto se c'è, altrimenti l'iniziale sul colore scelto. Il colore resta anche
 * dietro le parti trasparenti della foto. La dimensione si imposta dal contenitore con
 * `--avatar-size`. È decorativo: il nome va scritto accanto o nell'etichetta del controllo.
 */
@Component({
  selector: 'pp-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'aria-hidden': 'true',
    '[style.background-color]': 'background()',
    '[attr.data-letter]': 'tone()',
  },
  styles: `
    :host {
      position: relative;
      display: grid;
      flex: none;
      place-items: center;
      width: var(--avatar-size, 2.25rem);
      height: var(--avatar-size, 2.25rem);
      overflow: hidden;
      border-radius: 50%;
      font-size: calc(var(--avatar-size, 2.25rem) * 0.46);
      font-weight: var(--weight-title);
      line-height: 1;
      user-select: none;
    }

    /* Filo sottile sopra tutto: un avatar bianco resta visibile anche su una pagina bianca. */
    :host::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
      box-shadow: inset 0 0 0 1px var(--color-avatar-ring);
      pointer-events: none;
    }

    :host([data-letter='brand']) {
      color: var(--color-primary);
    }

    :host([data-letter='light']) {
      color: var(--color-on-primary);
    }

    :host([data-letter='dark']) {
      color: var(--color-text);
    }

    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  `,
  template: `
    @if (image(); as url) {
      <img [src]="url" alt="" draggable="false" (error)="broken.set(url)" />
    } @else {
      <span>{{ initial() }}</span>
    }
  `,
})
export class Avatar {
  readonly name = input.required<string>();
  readonly color = input<string>();
  readonly src = input<string | null>(null);

  /** Ultimo indirizzo che non si è caricato: si torna all'iniziale finché non cambia. */
  protected readonly broken = signal<string | null>(null);

  protected readonly initial = computed(() => firstLetter(this.name()));
  protected readonly background = computed(() => normalizeAvatarColor(this.color()));
  protected readonly tone = computed(() => letterTone(this.background()));
  protected readonly image = computed(() => (this.src() === this.broken() ? null : this.src()));
}
