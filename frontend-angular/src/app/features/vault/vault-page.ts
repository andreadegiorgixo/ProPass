import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { errorMessage } from '../../core/api/api-error';
import { PasswordDto } from '../../core/api/models';
import { isTyping, overlayOpen } from '../../shared/keyboard';
import { Button } from '../../shared/ui/button';
import { ConfirmService } from '../../shared/ui/confirm';
import { Icon } from '../../shared/ui/icon';
import { IconButton } from '../../shared/ui/icon-button';
import { Mark } from '../../shared/ui/mark';
import { PageHero } from '../../shared/ui/page-hero';
import { ToastService } from '../../shared/ui/toast';
import { liveAnalysis } from '../security/live-analysis';
import { StatGrid } from '../security/stat-grid';
import { PasswordEditor } from './password-editor';
import { PasswordRow, RowTerms } from './password-row';
import { VaultFilterBar } from './vault-filter-bar';
import { NO_FILTERS } from './vault-filters';
import { SearchFilter, VaultService } from './vault-service';

@Component({
  selector: 'pp-vault-page',
  imports: [
    RouterLink,
    Button,
    IconButton,
    Icon,
    Mark,
    PageHero,
    PasswordRow,
    StatGrid,
    VaultFilterBar,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './vault-page.html',
  styleUrl: './vault-page.css',
  host: { '(document:keydown)': 'onDocumentKeydown($event)' },
})
export class VaultPage {
  protected readonly vault = inject(VaultService);
  private readonly editor = inject(PasswordEditor);
  private readonly confirmService = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly document = inject(DOCUMENT);
  protected readonly analysis = liveAnalysis(this.vault.entries);

  protected readonly filters: readonly { value: SearchFilter; label: string }[] = [
    { value: 'tutto', label: 'Tutto' },
    { value: 'nome', label: 'Nome' },
    { value: 'username', label: 'Username' },
    { value: 'link', label: 'Link' },
  ];

  /** Righe segnaposto durante il primo caricamento. */
  protected readonly placeholders = [0, 1, 2, 3, 4, 5];

  /** Id della password aperta nel pannello di modifica: la sua riga risulta selezionata. */
  protected readonly editingId = signal<number | null>(null);

  /** "42 password salvate": compare quando l'elenco completo è stato caricato. */
  protected readonly countLabel = computed(() => {
    const total = this.vault.total();
    if (total === null) {
      return '';
    }
    if (total === 0) {
      return 'Ancora nessuna password';
    }
    return total === 1 ? '1 password salvata' : `${total} password salvate`;
  });

  /** Dove evidenziare il testo cercato: solo nei campi su cui sta cercando il filtro. */
  protected readonly terms = computed<RowTerms>(() => {
    const term = this.vault.term();
    const filter = this.vault.filter();
    const applies = (field: SearchFilter) => (filter === 'tutto' || filter === field ? term : '');
    return { name: applies('nome'), username: applies('username'), link: applies('link') };
  });

  private readonly searchField = viewChild.required<ElementRef<HTMLInputElement>>('search');
  private readonly head = viewChild.required<PageHero>('head');

  // ---------------------------------------------------------------- ricerca

  protected onDocumentKeydown(event: KeyboardEvent): void {
    if (
      event.key !== '/' ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.defaultPrevented
    ) {
      return;
    }

    if (isTyping(event.target) || overlayOpen(this.document)) {
      return;
    }

    event.preventDefault();
    this.searchField().nativeElement.focus();
  }

  protected onSearchEscape(event: Event): void {
    if (this.vault.query() !== '') {
      event.preventDefault();
      this.vault.clearQuery();
    }
  }

  protected clearSearch(): void {
    this.vault.clearQuery();
    this.searchField().nativeElement.focus();
  }

  // ---------------------------------------------------------------- azioni sulle righe

  protected openCreate(): void {
    this.editor.create().subscribe();
  }

  protected openEdit(item: PasswordDto): void {
    this.editingId.set(item.id);
    this.editor.edit(item).subscribe(() => this.editingId.set(null));
  }

  protected async remove(item: PasswordDto): Promise<void> {
    const confirmed = await this.confirmService.confirm({
      title: `Spostare la password di ${item.nomePassword} nel cestino?`,
      message: 'Resta nel cestino per 30 giorni, poi viene cancellata.',
      confirmLabel: 'Sposta nel cestino',
      destructive: true,
    });
    if (!confirmed) {
      return;
    }

    this.vault.remove(item.id).subscribe({
      next: () => {
        this.toast.success('Password spostata nel cestino');
        // La riga non c'è più: il focus riparte dal titolo, non dal nulla.
        this.head().focusTitle();
      },
      error: (error: unknown) =>
        this.toast.error(errorMessage(error, 'Non è stato possibile eliminare la password.')),
    });
  }

  protected toggleFavorite(item: PasswordDto): void {
    this.vault.toggleFavorite(item).subscribe({
      error: (error: unknown) =>
        this.toast.error(errorMessage(error, 'Non è stato possibile aggiornare la password.')),
    });
  }

  protected resetFilters(): void {
    this.vault.filters.set(NO_FILTERS);
  }
}
