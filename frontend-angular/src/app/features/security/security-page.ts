import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { PasswordDto } from '../../core/api/models';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { Notice } from '../../shared/ui/notice';
import { PageHero } from '../../shared/ui/page-hero';
import { PasswordEditor } from '../vault/password-editor';
import { ISSUES, ISSUE_INFO, Issue, reviewQueue } from './audit';
import { SecurityStore } from './security-store';

interface Section {
  issue: Issue;
  count: number;
  /** Un solo gruppo, tranne per le password riutilizzate. */
  groups: PasswordDto[][];
}

@Component({
  selector: 'pp-security-page',
  imports: [DatePipe, DecimalPipe, RouterLink, Button, Icon, Notice, PageHero],
  providers: [SecurityStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './security.css',
  template: `
    <pp-page-hero title="Sicurezza" subtitle="L'analisi avviene nel tuo browser.">
      <div class="actions hero-actions">
        <button
          ppButton
          type="button"
          [loading]="store.checking()"
          [disabled]="store.checking() || !store.items()"
          (click)="store.check()"
        >
          Controlla le violazioni
        </button>
        @if (reviewable()) {
          <a ppButton variant="secondary" routerLink="/revisione">Revisione guidata</a>
        }
      </div>
    </pp-page-hero>

    <div class="pp-wrap body">
      @if (store.error(); as message) {
        <div class="state" role="alert">
          <p>{{ message }}</p>
          <button ppButton variant="secondary" type="button" (click)="store.load()">Riprova</button>
        </div>
      } @else if (store.analysis(); as analysis) {
        <div>
          <p class="muted">
            @if (store.checkedAt(); as when) {
              Ultimo controllo delle violazioni: {{ when | date: 'd MMM y, HH:mm' }}.
            } @else {
              Violazioni mai controllate.
            }
            Al servizio Pwned Passwords arrivano solo i primi 5 caratteri di un'impronta della
            password.
          </p>
          @if (store.unanswered() > 0) {
            <pp-notice tone="error">
              Il servizio non ha risposto per {{ store.unanswered() }} password: restano i risultati
              precedenti. Riprova più tardi.
            </pp-notice>
          }
          @if (store.checkError(); as message) {
            <pp-notice tone="error">{{ message }}</pp-notice>
          }
        </div>

        <section class="pp-card" aria-labelledby="score-title">
          <h2 id="score-title" class="title">Punteggio</h2>
          <p class="score">
            <strong>{{ analysis.health }}</strong> su 100
          </p>
          <div class="meter" aria-hidden="true">
            <span [style.width.%]="analysis.health"></span>
          </div>
        </section>

        @for (section of sections(); track section.issue) {
          <section class="pp-card" [attr.aria-labelledby]="'issue-' + section.issue">
            <h2 class="title" [id]="'issue-' + section.issue">
              {{ info[section.issue].plural }} ({{ section.count }})
            </h2>
            <p class="muted">{{ info[section.issue].help }}</p>
            @for (group of section.groups; track $index) {
              @if (section.issue === 'reused') {
                <h3 class="muted group">Gruppo {{ $index + 1 }} · {{ group.length }} voci</h3>
              }
              <ul>
                @for (item of group; track item.id) {
                  <li class="entry">
                    <span class="info">
                      <span class="name">{{ item.nomePassword }}</span
                      ><br />
                      <span class="muted">
                        {{ item.username }}
                        @if (section.issue === 'compromised') {
                          · vista {{ item.violazioni | number }} volte
                        }
                      </span>
                    </span>
                    <button
                      ppButton
                      variant="secondary"
                      type="button"
                      [attr.aria-label]="'Correggi ' + item.nomePassword"
                      (click)="fix(item, section.issue)"
                    >
                      <pp-icon name="pencil" [size]="18" />
                      Correggi
                    </button>
                  </li>
                }
              </ul>
            }
          </section>
        } @empty {
          <p class="pp-card state">Nessun problema rilevato.</p>
        }
      } @else {
        <p class="state" role="status">Analisi in corso…</p>
      }
    </div>
  `,
})
export class SecurityPage {
  protected readonly store = inject(SecurityStore);
  private readonly editor = inject(PasswordEditor);
  protected readonly info = ISSUE_INFO;

  protected readonly reviewable = computed(() => {
    const analysis = this.store.analysis();
    return !!analysis && reviewQueue(this.store.items()!, analysis).length > 0;
  });

  protected readonly sections = computed<Section[]>(() => {
    const analysis = this.store.analysis();
    const items = this.store.items();
    if (!analysis || !items) {
      return [];
    }
    const byId = new Map(items.map((item) => [item.id, item]));
    return ISSUES.filter((issue) => analysis.counts[issue] > 0).map((issue) => ({
      issue,
      count: analysis.counts[issue],
      groups:
        issue === 'reused'
          ? analysis.reusedGroups.map((ids) => ids.map((id) => byId.get(id)!))
          : [items.filter((item) => analysis.byId.get(item.id)!.issues.includes(issue))],
    }));
  });

  protected fix(item: PasswordDto, issue: Issue): void {
    this.editor.edit(item, { generate: issue !== 'no2fa' }).subscribe((saved) => {
      if (saved) {
        this.store.load();
      }
    });
  }
}
