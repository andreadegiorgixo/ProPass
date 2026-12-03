import { Dialog } from '@angular/cdk/dialog';
import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { ConnectedPosition } from '@angular/cdk/overlay';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import { PasswordDto } from '../../core/api/models';
import { SecureClipboard } from '../../shared/secure-clipboard';
import { charKind, firstLetter } from '../../shared/text';
import { Icon } from '../../shared/ui/icon';
import { IconButton } from '../../shared/ui/icon-button';
import { Highlight } from './highlight';
import { openLargePassword } from './large-password';
import { displayLink, safeHref } from './link';
import { tileLook } from './tile-look';

/** Testo cercato in ciascun campo della riga: vuoto dove il filtro non lo riguarda. */
export interface RowTerms {
  name: string;
  username: string;
  link: string;
}

const COPIED_FEEDBACK_MS = 1600;

/**
 * Una riga del vault: tessera con l'iniziale, nome, link, username, password e azioni.
 * La password parte nascosta; mostrandola, i caratteri compaiono uno dopo l'altro.
 */
@Component({
  selector: 'pp-password-row',
  imports: [CdkMenu, CdkMenuItem, CdkMenuTrigger, Icon, IconButton, Highlight],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './password-row.css',
  template: `
    <article class="row" [class.row--selected]="selected()">
      <span
        class="tile"
        [attr.data-shape]="look().shape"
        [attr.data-tone]="look().tone"
        aria-hidden="true"
      >
        {{ initial() }}
      </span>

      <div class="site">
        <h2 class="name">
          <pp-highlight [text]="item().nomePassword" [term]="terms().name" />
          @if (item().preferita) {
            <pp-icon class="star" name="star" [size]="16" />
            <span class="sr-only">(preferita)</span>
          }
        </h2>
        @if (href(); as url) {
          <a class="link" [href]="url" target="_blank" rel="noopener noreferrer">
            <pp-highlight [text]="shownLink()" [term]="terms().link" />
          </a>
        } @else {
          <span class="link"><pp-highlight [text]="shownLink()" [term]="terms().link" /></span>
        }
        @if (item().cartella || item().etichette.length > 0) {
          <p class="tags">
            @if (item().cartella; as folder) {
              <span class="tag tag--folder"
                ><span class="sr-only">Cartella: </span>{{ folder }}</span
              >
            }
            @for (tag of item().etichette; track tag) {
              <span class="tag">{{ tag }}</span>
            }
          </p>
        }
      </div>

      <p class="user">
        <span class="sr-only">Username: </span>
        <pp-highlight [text]="item().username" [term]="terms().username" />
      </p>

      <div class="secret">
        <code class="secret-text">
          @if (revealed()) {
            <span class="sr-only">Password: {{ item().password }}</span>
            <span class="chars" aria-hidden="true">
              @for (char of chars(); track $index) {
                <span class="char" [style.--i]="$index" [attr.data-kind]="kind(char)">{{
                  char
                }}</span>
              }
            </span>
          } @else {
            <span aria-hidden="true">{{ mask }}</span>
            <span class="sr-only">Password nascosta</span>
          }
        </code>
        <button
          ppIconButton
          type="button"
          [label]="
            (revealed() ? 'Nascondi password di ' : 'Mostra password di ') + item().nomePassword
          "
          [attr.aria-pressed]="revealed()"
          (click)="revealed.set(!revealed())"
        >
          <pp-icon [name]="revealed() ? 'eye-off' : 'eye'" />
        </button>
        <button
          ppIconButton
          class="copy"
          type="button"
          [class.copy--done]="copied()"
          [label]="'Copia password di ' + item().nomePassword"
          (click)="copyPassword()"
        >
          <pp-icon [name]="copied() ? 'check' : 'copy'" />
        </button>
      </div>

      <button
        ppIconButton
        class="more"
        type="button"
        [label]="'Altre azioni per ' + item().nomePassword"
        [cdkMenuTriggerFor]="actions"
        [cdkMenuPosition]="menuPosition"
      >
        <pp-icon name="more" />
      </button>
    </article>

    <ng-template #actions>
      <div class="pp-menu" cdkMenu [attr.aria-label]="'Azioni per ' + item().nomePassword">
        <button
          class="pp-menu-item"
          type="button"
          cdkMenuItem
          (cdkMenuItemTriggered)="choose('edit')"
        >
          <pp-icon name="pencil" />
          Modifica
        </button>
        <button
          class="pp-menu-item"
          type="button"
          cdkMenuItem
          (cdkMenuItemTriggered)="choose('favorite')"
        >
          <pp-icon name="star" />
          {{ item().preferita ? 'Togli dalle preferite' : 'Aggiungi alle preferite' }}
        </button>
        <button class="pp-menu-item" type="button" cdkMenuItem (cdkMenuItemTriggered)="showLarge()">
          <pp-icon name="maximize" />
          Mostra in grande
        </button>
        <button
          class="pp-menu-item pp-menu-item--danger"
          type="button"
          cdkMenuItem
          (cdkMenuItemTriggered)="choose('remove')"
        >
          <pp-icon name="trash" />
          Elimina
        </button>
      </div>
    </ng-template>
  `,
})
export class PasswordRow {
  private readonly clipboard = inject(SecureClipboard);
  private readonly dialog = inject(Dialog);

  readonly item = input.required<PasswordDto>();
  /** La riga è quella aperta nel pannello di modifica. */
  readonly selected = input(false);
  readonly terms = input<RowTerms>({ name: '', username: '', link: '' });

  readonly edit = output<PasswordDto>();
  readonly remove = output<PasswordDto>();
  readonly favorite = output<PasswordDto>();

  protected readonly revealed = signal(false);
  /** Per un attimo dopo la copia il bottone mostra una spunta. */
  protected readonly copied = signal(false);
  /** Lunghezza fissa: la password mascherata non rivela quanto è lunga. */
  protected readonly mask = '••••••••••';

  protected readonly initial = computed(() => firstLetter(this.item().nomePassword));
  protected readonly look = computed(() => tileLook(this.item().nomePassword));
  protected readonly chars = computed(() => Array.from(this.item().password));
  protected readonly href = computed(() => safeHref(this.item().link));
  protected readonly shownLink = computed(() => displayLink(this.item().link));

  private copiedTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.copiedTimer));
  }

  protected readonly menuPosition: ConnectedPosition[] = [
    { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 4 },
  ];

  protected copyPassword(): void {
    if (!this.clipboard.copy(this.item().password)) {
      return;
    }

    this.copied.set(true);
    clearTimeout(this.copiedTimer);
    this.copiedTimer = setTimeout(() => this.copied.set(false), COPIED_FEEDBACK_MS);
  }

  protected readonly kind = charKind;

  protected showLarge(): void {
    const { nomePassword: name, password } = this.item();
    setTimeout(() => openLargePassword(this.dialog, { name, password }));
  }

  protected choose(action: 'edit' | 'remove' | 'favorite'): void {
    // Il menu, chiudendosi, rimette il focus sul suo pulsante: l'azione parte subito dopo,
    // così una finestra aperta da qui non si vede sottrarre il focus.
    setTimeout(() => this[action].emit(this.item()));
  }
}
