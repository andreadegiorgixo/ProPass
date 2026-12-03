import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { AreaChart } from '../../shared/ui/area-chart';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { PageHero } from '../../shared/ui/page-hero';
import { SCORE_LABELS, Score } from '../generator/generator';
import { PasswordEditor } from '../vault/password-editor';
import { SecurityStore } from './security-store';
import { StatGrid } from './stat-grid';
import { trends } from './trends';

@Component({
  selector: 'pp-overview-page',
  imports: [DatePipe, RouterLink, AreaChart, Button, Icon, PageHero, StatGrid],
  providers: [SecurityStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './security.css',
  styles: `
    :host {
      display: block;
      container-type: inline-size;
    }

    .section-head {
      margin-top: var(--space-4);
    }

    .section-head p {
      color: var(--color-text-muted);
    }

    .charts,
    .panels {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-6);
    }

    @container (min-width: 60rem) {
      .charts {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
    }

    @container (min-width: 48rem) {
      .panels {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    .chart {
      display: flex;
      flex-direction: column;
      gap: var(--space-6);
    }

    .chart-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-3);
    }

    .chart-name {
      color: var(--color-text-muted);
      font-size: var(--text-16);
      font-weight: var(--weight-regular);
      letter-spacing: normal;
    }

    .figure {
      font-size: var(--text-32);
      font-weight: var(--weight-logo);
      line-height: var(--leading-title);
    }

    .badge {
      padding: var(--space-1) var(--space-3);
      background: var(--color-primary-soft);
      border-radius: var(--radius-pill);
      color: var(--color-primary-text);
      font-size: var(--text-14);
      font-weight: var(--weight-medium);
    }
  `,
  template: `
    <pp-page-hero title="Panoramica" subtitle="Il tuo vault in un colpo d'occhio.">
      <div class="actions hero-actions">
        <button ppButton type="button" (click)="create()">
          <pp-icon name="plus" />
          Nuova password
        </button>
        <a ppButton variant="secondary" routerLink="/generatore">Genera una password</a>
      </div>
    </pp-page-hero>

    <div class="pp-wrap body">
      @if (store.error(); as message) {
        <div class="pp-card state" role="alert">
          <p>{{ message }}</p>
          <button ppButton variant="secondary" type="button" (click)="store.load()">Riprova</button>
        </div>
      } @else if (store.analysis(); as analysis) {
        @if (analysis.counts.total === 0) {
          <div class="pp-card state">
            <h2 class="title">Il vault è vuoto</h2>
            <button ppButton type="button" (click)="create()">Aggiungi la prima password</button>
          </div>
        } @else {
          <pp-stat-grid [items]="store.items()!" [analysis]="analysis" />

          <div class="section-head">
            <h2 class="title">Andamento</h2>
            <p>Gli ultimi otto mesi delle password che hai ora nel vault.</p>
          </div>

          <div class="charts">
            @for (chart of charts(); track chart.name) {
              <section class="pp-card chart" [attr.aria-label]="chart.name">
                <div class="chart-head">
                  <div>
                    <h3 class="chart-name">{{ chart.name }}</h3>
                    <p class="figure">{{ chart.figure }}</p>
                  </div>
                  <span class="badge">{{ chart.badge }}</span>
                </div>
                <pp-area-chart
                  [name]="chart.name"
                  [labels]="chart.labels"
                  [values]="chart.values"
                />
              </section>
            }
          </div>

          <div class="panels">
            <section class="pp-card" aria-labelledby="health-title">
              <h2 id="health-title" class="title">Salute del vault</h2>
              <p class="score">
                <strong>{{ analysis.health }}</strong> su 100
              </p>
              <div class="meter" aria-hidden="true">
                <span [style.width.%]="analysis.health"></span>
              </div>
            </section>

            <section class="pp-card" aria-labelledby="strength-title">
              <h2 id="strength-title" class="title">Robustezza</h2>
              <ul>
                @for (row of bars(); track row.label) {
                  <li class="bar">
                    <span>{{ row.label }}</span>
                    <span class="meter" aria-hidden="true"
                      ><span [style.width.%]="row.share"></span
                    ></span>
                    <span>{{ row.count }}</span>
                  </li>
                }
              </ul>
            </section>
          </div>

          <section class="pp-card" aria-labelledby="recent-title">
            <h2 id="recent-title" class="title">Cambiate di recente</h2>
            <ul>
              @for (item of recent(); track item.id) {
                <li class="entry">
                  <span class="info name">{{ item.nomePassword }}</span>
                  <span class="muted">{{ item.passwordCambiataIl | date: 'd MMM y' }}</span>
                </li>
              }
            </ul>
          </section>
        }
      } @else {
        <p class="pp-card state" role="status">Analisi in corso…</p>
      }
    </div>
  `,
})
export class OverviewPage {
  protected readonly store = inject(SecurityStore);
  private readonly editor = inject(PasswordEditor);
  private readonly router = inject(Router);

  protected readonly charts = computed(() => {
    const { labels, total, added, changed } = trends(this.store.items() ?? []);
    const month = 'questo mese';
    return [
      {
        name: 'Password nel vault',
        labels,
        values: total,
        figure: total.at(-1)!,
        badge: `+${added.at(-1)} ${month}`,
      },
      { name: 'Password aggiunte', labels, values: added, figure: added.at(-1)!, badge: month },
      { name: 'Password cambiate', labels, values: changed, figure: changed.at(-1)!, badge: month },
    ];
  });

  protected readonly bars = computed(() => {
    const analysis = this.store.analysis();
    if (!analysis) {
      return [];
    }
    const total = Math.max(1, analysis.counts.total);
    return analysis.distribution.map((count, score) => ({
      label: SCORE_LABELS[score as Score],
      count,
      share: (count / total) * 100,
    }));
  });

  protected readonly recent = computed(() =>
    [...(this.store.items() ?? [])]
      .sort((a, b) => b.passwordCambiataIl.localeCompare(a.passwordCambiataIl) || b.id - a.id)
      .slice(0, 5),
  );

  protected create(): void {
    this.editor.create().subscribe((saved) => {
      if (saved) {
        void this.router.navigate(['/vault']);
      }
    });
  }
}
