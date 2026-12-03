import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { Button } from '../../shared/ui/button';
import { PageHero } from '../../shared/ui/page-hero';
import { PasswordEditor } from '../vault/password-editor';
import { reviewQueue } from './audit';
import { IssueBadges } from './issue-badges';
import { SecurityStore } from './security-store';

/** Un problema alla volta, dal più grave. */
@Component({
  selector: 'pp-review-page',
  imports: [RouterLink, Button, PageHero, IssueBadges],
  providers: [SecurityStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './security.css',
  template: `
    <pp-page-hero title="Revisione guidata" subtitle="Un problema alla volta." />

    <div class="pp-wrap body">
      @if (store.error(); as message) {
        <div class="state" role="alert">
          <p>{{ message }}</p>
          <button ppButton variant="secondary" type="button" (click)="store.load()">Riprova</button>
        </div>
      } @else if (queue(); as ids) {
        @if (index() >= ids.length) {
          <div class="pp-card state">
            <h2 class="title">Revisione completata</h2>
            <a ppButton routerLink="/sicurezza">Torna a Sicurezza</a>
          </div>
        } @else {
          <section class="pp-card" aria-live="polite">
            <p class="muted">Problema {{ index() + 1 }} di {{ ids.length }}</p>
            @if (current(); as item) {
              <h2 class="title">{{ item.nomePassword }}</h2>
              <p class="muted">{{ item.username }} · {{ item.link }}</p>
              <pp-issue-badges [issues]="issues()" />
              <p>Cambia la password sul sito, poi salva qui quella nuova.</p>
              <div class="actions">
                <button ppButton type="button" (click)="fix()">Cambia la password</button>
                <button ppButton variant="secondary" type="button" (click)="next()">Salta</button>
              </div>
            } @else {
              <p>Questa voce non esiste più.</p>
              <button ppButton variant="secondary" type="button" (click)="next()">Avanti</button>
            }
          </section>
        }
      } @else {
        <p class="state" role="status">Analisi in corso…</p>
      }
    </div>
  `,
  styles: `
    section {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: var(--space-3);
    }
  `,
})
export class ReviewPage {
  protected readonly store = inject(SecurityStore);
  private readonly editor = inject(PasswordEditor);

  /** La coda si fissa all'inizio: le voci sistemate non la rimescolano. */
  protected readonly queue = signal<number[] | null>(null);
  protected readonly index = signal(0);

  protected readonly current = computed(() => {
    const id = this.queue()?.[this.index()];
    return this.store.items()?.find((item) => item.id === id) ?? null;
  });
  protected readonly issues = computed(
    () => this.store.analysis()?.byId.get(this.current()?.id ?? -1)?.issues ?? [],
  );

  constructor() {
    effect(() => {
      const analysis = this.store.analysis();
      if (analysis && untracked(this.queue) === null) {
        this.queue.set(reviewQueue(untracked(this.store.items)!, analysis));
      }
    });
  }

  protected fix(): void {
    this.editor.edit(this.current()!, { generate: true }).subscribe((saved) => {
      if (saved) {
        this.next();
        this.store.load();
      }
    });
  }

  protected next(): void {
    this.index.update((index) => index + 1);
  }
}
