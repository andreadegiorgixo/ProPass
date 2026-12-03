import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { ISSUE_INFO, Issue } from './audit';

@Component({
  selector: 'pp-issue-badges',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-1);
    }

    .badge {
      padding: 0 var(--space-2);
      border-radius: var(--radius-pill);
      background: var(--color-primary-tint);
      color: var(--color-primary-text);
      font-size: var(--text-14);
      font-weight: var(--weight-medium);
    }

    .badge[data-issue='compromised'],
    .badge[data-issue='weak'] {
      background: var(--color-danger-soft);
      color: var(--color-danger);
    }
  `,
  template: `
    @for (issue of issues(); track issue) {
      <span class="badge" [attr.data-issue]="issue">{{ info[issue].label }}</span>
    }
  `,
})
export class IssueBadges {
  readonly issues = input.required<readonly Issue[]>();
  protected readonly info = ISSUE_INFO;
}
