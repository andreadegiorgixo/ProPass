import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, of } from 'rxjs';

import { errorMessage } from '../../core/api/api-error';
import { ActivityDto, PasswordDto } from '../../core/api/models';
import { SecurityApi } from '../../core/api/security-api';
import { Button } from '../../shared/ui/button';
import { PageHero } from '../../shared/ui/page-hero';
import { VaultService } from '../vault/vault-service';
import {
  ACTIVITY_GROUPS,
  ACTIVITY_LABELS,
  ACTIVITY_PERIODS,
  ActivityGroup,
  WARNING_ACTIVITIES,
  activityGroup,
} from './activity-labels';

interface Row extends ActivityDto {
  label: string;
  /** Nome della password interessata, se esiste ancora. */
  name: string | null;
  warning: boolean;
}

@Component({
  selector: 'pp-activity-page',
  imports: [DatePipe, Button, PageHero],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .body {
      padding-block: var(--space-6) var(--space-16);
    }

    .body > * {
      max-width: 64rem;
    }

    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-3);
      margin-bottom: var(--space-4);
    }

    .filter {
      display: flex;
      flex-direction: column;
      gap: var(--space-1);
      font-size: var(--text-14);
      font-weight: var(--weight-medium);
    }

    .filter select {
      min-height: var(--icon-button-size);
      min-width: 11rem;
      padding: 0 var(--space-3);
      border: 1.5px solid var(--color-border-control);
      border-radius: var(--radius-pill);
      background: var(--color-bg);
      color: var(--color-text);
      font: inherit;
    }

    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: var(--space-1) var(--space-4);
      padding: var(--space-4) 0;
      border-bottom: 1px solid var(--color-border);
      overflow-wrap: anywhere;
    }

    .row--warning .what {
      color: var(--color-danger);
    }

    .meta,
    .state {
      color: var(--color-text-muted);
      font-size: var(--text-14);
    }

    .state {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--space-4);
      padding-block: var(--space-12);
    }
  `,
  template: `
    <pp-page-hero
      title="Attività"
      subtitle="Cosa è successo al tuo account negli ultimi 180 giorni."
    />

    <div class="pp-wrap body">
      <div class="pp-card">
        @if (error(); as message) {
          <div class="state" role="alert">
            <p>{{ message }}</p>
            <button ppButton variant="secondary" type="button" (click)="load()">Riprova</button>
          </div>
        } @else if (shown(); as list) {
          <div class="filters">
            <label class="filter">
              Tipo
              <select (change)="group.set($any($event.target).value)">
                @for (option of groups; track option.value) {
                  <option [value]="option.value" [selected]="group() === option.value">
                    {{ option.label }}
                  </option>
                }
              </select>
            </label>
            <label class="filter">
              Periodo
              <select (change)="days.set(+$any($event.target).value)">
                @for (option of periods; track option.days) {
                  <option [value]="option.days" [selected]="days() === option.days">
                    {{ option.label }}
                  </option>
                }
              </select>
            </label>
          </div>
          <ul>
            @for (row of list; track row.id) {
              <li class="row" [class.row--warning]="row.warning">
                <p class="what">
                  <strong>{{ row.label }}</strong>
                  @if (row.name) {
                    · {{ row.name }}
                  }
                </p>
                <p class="meta">
                  {{ row.quando | date: 'd MMM y, HH:mm' }} · {{ row.browser }} · {{ row.ip }}
                </p>
              </li>
            } @empty {
              <li class="state">
                {{
                  rows()?.length
                    ? 'Nessuna attività con questi filtri.'
                    : 'Ancora nessuna attività.'
                }}
              </li>
            }
          </ul>
        } @else {
          <p class="state" role="status">Caricamento delle attività…</p>
        }
      </div>
    </div>
  `,
})
export class ActivityPage {
  private readonly api = inject(SecurityApi);
  private readonly vault = inject(VaultService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly rows = signal<Row[] | null>(null);
  protected readonly groups = ACTIVITY_GROUPS;
  protected readonly periods = ACTIVITY_PERIODS;
  protected readonly group = signal<ActivityGroup | ''>('');
  protected readonly days = signal(0);
  protected readonly shown = computed(() => {
    const group = this.group();
    const since = this.days() === 0 ? 0 : Date.now() - this.days() * 86_400_000;
    return this.rows()?.filter(
      (row) =>
        (group === '' || activityGroup(row.tipo) === group) &&
        (since === 0 || Date.parse(row.quando) >= since),
    );
  });
  protected readonly error = signal('');

  constructor() {
    this.load();
  }

  protected load(): void {
    this.error.set('');
    // I nomi si abbinano qui: nel registro ci sono solo gli id. Se non arrivano, si va senza.
    const none = of<PasswordDto[]>([]);
    forkJoin({
      activity: this.api.activity(),
      vault: this.vault.listAll().pipe(catchError(() => none)),
      trash: this.vault.trash().pipe(catchError(() => none)),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ activity, vault, trash }) => {
          const names = new Map([...vault, ...trash].map((item) => [item.id, item.nomePassword]));
          this.rows.set(
            activity.map((entry) => ({
              ...entry,
              label: ACTIVITY_LABELS[entry.tipo] ?? entry.tipo,
              name: entry.riferimento === null ? null : (names.get(entry.riferimento) ?? null),
              warning: WARNING_ACTIVITIES.has(entry.tipo),
            })),
          );
        },
        error: (error: unknown) =>
          this.error.set(errorMessage(error, 'Non riusciamo a leggere il registro.')),
      });
  }
}
