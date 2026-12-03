import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { SCORE_LABELS, Score } from '../../features/generator/generator';

/** Robustezza in cinque tacche, con la parola scritta: il colore da solo non basta. */
@Component({
  selector: 'pp-strength-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: var(--space-3);
    }

    .track {
      display: flex;
      flex: 1 1 auto;
      gap: var(--space-1);
    }

    .step {
      flex: 1;
      height: 0.375rem;
      border-radius: var(--radius-pill);
      background: var(--color-surface-muted);
    }

    .step--on {
      background: var(--color-primary);
    }

    :host([data-score='0']) .step--on,
    :host([data-score='1']) .step--on {
      background: var(--color-danger);
    }

    :host([data-score='2']) .step--on {
      background: var(--color-primary-mid);
    }

    .label {
      min-width: 7.5rem;
      text-align: right;
      font-size: var(--text-14);
      font-weight: var(--weight-medium);
    }
  `,
  host: { '[attr.data-score]': 'score()' },
  template: `
    <span class="track" aria-hidden="true">
      @for (step of steps; track step) {
        <span class="step" [class.step--on]="step <= score()"></span>
      }
    </span>
    <span class="label"><span class="sr-only">Robustezza: </span>{{ label() }}</span>
  `,
})
export class StrengthBar {
  readonly score = input.required<Score>();
  protected readonly steps = [0, 1, 2, 3, 4];
  protected readonly label = computed(() => SCORE_LABELS[this.score()]);
}
