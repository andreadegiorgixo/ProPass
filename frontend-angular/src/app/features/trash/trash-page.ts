import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';

import { errorMessage } from '../../core/api/api-error';
import { PasswordDto } from '../../core/api/models';
import { Button } from '../../shared/ui/button';
import { ConfirmService } from '../../shared/ui/confirm';
import { Icon } from '../../shared/ui/icon';
import { IconButton } from '../../shared/ui/icon-button';
import { PageHero } from '../../shared/ui/page-hero';
import { ToastService } from '../../shared/ui/toast';
import { VaultService } from '../vault/vault-service';
import { daysLeft } from './days-left';

@Component({
  selector: 'pp-trash-page',
  imports: [DatePipe, Button, Icon, IconButton, PageHero],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .body {
      padding-block: var(--space-6) var(--space-16);
    }

    .tools {
      display: flex;
      justify-content: flex-end;
    }

    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-3);
      padding: var(--space-4) 0;
      border-bottom: 1px solid var(--color-border);
    }

    .info {
      flex: 1 1 14rem;
      min-width: 0;
      overflow-wrap: anywhere;
    }

    .name {
      font-size: var(--text-18);
    }

    .meta,
    .state-text {
      color: var(--color-text-muted);
      font-size: var(--text-14);
    }

    .state {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--space-4);
      padding-block: var(--space-12);
      text-align: center;
    }
  `,
  template: `
    <pp-page-hero title="Cestino" subtitle="Le password restano qui per 30 giorni." />

    <div class="pp-wrap body">
      <div class="pp-card">
        @if (error(); as message) {
          <div class="state" role="alert">
            <p>{{ message }}</p>
            <button ppButton variant="secondary" type="button" (click)="load()">Riprova</button>
          </div>
        } @else if (items(); as list) {
          @if (list.length === 0) {
            <div class="state">
              <h2 class="name">Il cestino è vuoto</h2>
              <p class="state-text">Le password che elimini compaiono qui.</p>
            </div>
          } @else {
            <div class="tools">
              <button ppButton variant="danger-outline" type="button" (click)="emptyAll()">
                Svuota il cestino
              </button>
            </div>
            <ul>
              @for (item of list; track item.id) {
                <li class="row">
                  <div class="info">
                    <h2 class="name">{{ item.nomePassword }}</h2>
                    <p class="meta">
                      {{ item.username }} · eliminata il {{ item.eliminataIl | date: 'd MMM y' }} ·
                      {{ remaining(item) }}
                    </p>
                  </div>
                  <button ppButton variant="secondary" type="button" (click)="restore(item)">
                    <pp-icon name="restore" [size]="18" />
                    Ripristina
                  </button>
                  <button
                    ppIconButton
                    type="button"
                    [label]="'Cancella per sempre ' + item.nomePassword"
                    (click)="destroy(item)"
                  >
                    <pp-icon name="trash" />
                  </button>
                </li>
              }
            </ul>
          }
        } @else {
          <p class="state" role="status">Caricamento del cestino…</p>
        }
      </div>
    </div>
  `,
})
export class TrashPage {
  private readonly vault = inject(VaultService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly items = signal<PasswordDto[] | null>(null);
  protected readonly error = signal('');

  constructor() {
    this.load();
  }

  protected load(): void {
    this.error.set('');
    this.vault
      .trash()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => this.items.set(items),
        error: (error: unknown) =>
          this.error.set(errorMessage(error, 'Non riusciamo ad aprire il cestino.')),
      });
  }

  protected remaining(item: PasswordDto): string {
    const days = daysLeft(item.eliminataIl!);
    return days <= 1 ? 'sparisce entro domani' : `ancora ${days} giorni`;
  }

  protected restore(item: PasswordDto): void {
    this.run(this.vault.restore(item.id), 'Password ripristinata', [item.id]);
  }

  protected async destroy(item: PasswordDto): Promise<void> {
    const confirmed = await this.confirm.confirm({
      title: `Cancellare per sempre ${item.nomePassword}?`,
      message: "L'operazione non si può annullare.",
      confirmLabel: 'Cancella per sempre',
      destructive: true,
    });
    if (confirmed) {
      this.run(this.vault.destroy(item.id), 'Password cancellata', [item.id]);
    }
  }

  protected async emptyAll(): Promise<void> {
    const ids = (this.items() ?? []).map((item) => item.id);
    const confirmed = await this.confirm.confirm({
      title: 'Svuotare il cestino?',
      message: `Verranno cancellate per sempre ${ids.length === 1 ? '1 password' : `${ids.length} password`}.`,
      confirmLabel: 'Svuota',
      destructive: true,
    });
    if (confirmed) {
      this.run(this.vault.emptyTrash(), 'Cestino svuotato', ids);
    }
  }

  private run(action: Observable<unknown>, done: string, removed: number[]): void {
    action.subscribe({
      next: () => {
        this.items.update((list) => list?.filter((item) => !removed.includes(item.id)) ?? null);
        this.toast.success(done);
      },
      error: (error: unknown) => {
        this.toast.error(errorMessage(error, 'Operazione non riuscita. Riprova.'));
        this.load();
      },
    });
  }
}
