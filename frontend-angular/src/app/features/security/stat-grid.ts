import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { PasswordDto } from '../../core/api/models';
import { Icon } from '../../shared/ui/icon';
import { Analysis } from './audit';
import { statCards } from './stats';

/** I riquadri con i numeri del vault: cerchio colorato nei colori di YouPass, cifra grande, nome e dettaglio. */
@Component({
  selector: 'pp-stat-grid',
  imports: [NgTemplateOutlet, RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: block;
      container-type: inline-size;
    }

    ul {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--space-3);
    }

    @container (min-width: 36rem) {
      ul {
        gap: var(--space-6);
      }
    }

    @container (min-width: 52rem) {
      ul {
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }
    }

    li {
      display: flex;
    }

    .card {
      display: flex;
      flex: 1;
      flex-direction: column;
      align-items: flex-start;
      color: var(--color-text);
      font-weight: var(--weight-regular);
      text-decoration: none;
    }

    /* Più stretti delle altre schede: etichetta e dettaglio restano sulla stessa riga. */
    @media (min-width: 40rem) {
      .card {
        padding: var(--space-6) var(--space-5);
      }
    }

    a.card {
      transition: box-shadow var(--motion-fast);
    }

    @media (hover: hover) {
      a.card:hover {
        box-shadow: var(--shadow-floating);
        color: var(--color-text);
      }
    }

    .circle {
      display: grid;
      place-items: center;
      width: 3.5rem;
      height: 3.5rem;
      border-radius: 50%;
    }

    .circle[data-tone='primary'] {
      background: var(--color-primary);
      color: var(--color-on-primary);
    }
    .circle[data-tone='mid'] {
      background: var(--color-primary-mid);
      color: var(--color-on-primary);
    }
    .circle[data-tone='tint'] {
      background: var(--color-primary-tint);
      color: var(--color-primary-text);
    }
    .circle[data-tone='accent'] {
      background: var(--color-accent);
      color: var(--color-on-accent);
    }

    .value {
      margin-top: var(--space-5);
      font-size: var(--text-32);
      font-weight: var(--weight-logo);
      line-height: var(--leading-title);
    }

    .foot {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-self: stretch;
      gap: 0 var(--space-3);
      margin-top: var(--space-1);
      font-size: var(--text-14);
    }

    .label {
      color: var(--color-text-muted);
    }

    .note {
      color: var(--color-text-muted);
      font-weight: var(--weight-medium);
    }

    .note[data-kind='good'] {
      color: var(--color-primary-text);
    }

    .note[data-kind='bad'] {
      color: var(--color-danger);
    }
  `,
  template: `
    <ul>
      @for (card of cards(); track card.label) {
        <li>
          @if (card.link) {
            <a class="pp-card card" [routerLink]="card.link">
              <ng-container *ngTemplateOutlet="body; context: { $implicit: card }" />
            </a>
          } @else {
            <div class="pp-card card">
              <ng-container *ngTemplateOutlet="body; context: { $implicit: card }" />
            </div>
          }
        </li>
      }
    </ul>

    <ng-template #body let-card>
      <span class="circle" [attr.data-tone]="card.tone">
        <pp-icon [name]="card.icon" [size]="26" />
      </span>
      <strong class="value">{{ card.value }}</strong>
      <span class="foot">
        <span class="label">{{ card.label }}</span>
        <span class="note" [attr.data-kind]="card.kind">{{ card.note }}</span>
      </span>
    </ng-template>
  `,
})
export class StatGrid {
  readonly items = input.required<readonly PasswordDto[]>();
  readonly analysis = input.required<Analysis | null>();

  protected readonly cards = computed(() => statCards(this.items(), this.analysis()));
}
