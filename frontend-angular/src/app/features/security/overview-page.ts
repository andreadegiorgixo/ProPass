import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { SessionService } from '../../core/session/session-service';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { PageHero } from '../../shared/ui/page-hero';
import { SCORE_LABELS, Score } from '../generator/generator';
import { PasswordEditor } from '../vault/password-editor';
import { SecurityStore } from './security-store';

@Component({
  selector: 'pp-overview-page',
  imports: [DatePipe, RouterLink, Button, Icon, PageHero],
  providers: [SecurityStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './security.css',
  template: `
    <pp-page-hero title="Panoramica" [subtitle]="greeting()">
      <div class="actions hero-actions">
        <button ppButton variant="inverse" type="button" (click)="create()">
          <pp-icon name="plus" />
          Nuova password
        </button>
        <a ppButton variant="inverse-ghost" routerLink="/generatore">Genera una password</a>
      </div>
    </pp-page-hero>

    <div class="pp-wrap body">
      @if (store.error(); as message) {
        <div class="state" role="alert">
          <p>{{ message }}</p>
          <button ppButton variant="secondary" type="button" (click)="store.load()">Riprova</button>
        </div>
      } @else if (store.analysis(); as analysis) {
        @if (analysis.counts.total === 0) {
          <div class="state">
            <h2 class="title">Il vault è vuoto</h2>
            <button ppButton type="button" (click)="create()">Aggiungi la prima password</button>
          </div>
        } @else {
          <section aria-labelledby="health-title">
            <h2 id="health-title" class="title">Salute del vault</h2>
            <p class="score">
              <strong>{{ analysis.health }}</strong> su 100
            </p>
            <div class="meter" aria-hidden="true">
              <span [style.width.%]="analysis.health"></span>
            </div>
          </section>

          <div class="stats">
            <a class="stat" routerLink="/vault"
              ><strong>{{ analysis.counts.total }}</strong
              >Password</a
            >
            <a
              class="stat"
              [class.stat--alert]="analysis.counts.compromised > 0"
              routerLink="/sicurezza"
            >
              <strong>{{ analysis.counts.compromised }}</strong
              >Compromesse
            </a>
            <a class="stat" [class.stat--alert]="analysis.counts.weak > 0" routerLink="/sicurezza">
              <strong>{{ analysis.counts.weak }}</strong
              >Deboli
            </a>
            <a class="stat" routerLink="/sicurezza">
              <strong>{{ analysis.counts.reused }}</strong
              >Riutilizzate
            </a>
            <a class="stat" routerLink="/sicurezza">
              <strong>{{ analysis.counts.old }}</strong
              >Vecchie
            </a>
          </div>

          <section aria-labelledby="strength-title">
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

          <section aria-labelledby="recent-title">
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
        <p class="state" role="status">Analisi in corso…</p>
      }
    </div>
  `,
})
export class OverviewPage {
  protected readonly store = inject(SecurityStore);
  private readonly editor = inject(PasswordEditor);
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);

  protected readonly greeting = computed(() => `Ciao, ${this.session.account()?.username ?? ''}.`);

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
