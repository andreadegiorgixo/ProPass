import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Observable, catchError, of } from 'rxjs';

import { PasswordDto } from '../../core/api/models';
import { Icon } from '../../shared/ui/icon';
import { CommandAction, searchCommands, searchPasswords } from './command-search';

export interface PaletteData {
  passwords: Observable<PasswordDto[]>;
}

export type PaletteResult =
  | { type: 'edit' | 'copy'; item: PasswordDto }
  | { type: 'go'; path: string }
  | { type: CommandAction };

interface Option {
  index: number;
  label: string;
  detail: string;
  result: PaletteResult;
  item: PasswordDto | null;
}

interface Group {
  name: string;
  options: Option[];
}

/** Un campo solo per trovare password, lanciare azioni e cambiare pagina, tutto da tastiera. */
@Component({
  selector: 'pp-command-palette',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      max-height: min(36rem, calc(100dvh - 3rem));
    }

    .field {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      padding: var(--space-3) var(--space-5);
      border-bottom: 1px solid var(--color-border);
      color: var(--color-text-muted);
    }

    input {
      flex: 1 1 auto;
      min-width: 0;
      min-height: 3rem;
      background: transparent;
      border: 0;
      outline: none;
      font-size: var(--text-18);
      color: var(--color-text);
    }

    .field:focus-within {
      box-shadow: inset 0 -3px 0 var(--color-primary-text);
    }

    .list {
      overflow-y: auto;
      padding: var(--space-2);
    }

    .group-name {
      padding: var(--space-3) var(--space-3) var(--space-1);
      color: var(--color-text-muted);
      font-size: var(--text-14);
      font-weight: var(--weight-medium);
    }

    .line {
      display: flex;
      align-items: center;
      gap: var(--space-1);
      border-radius: var(--radius-field);
    }

    .line--active {
      background: var(--color-primary-soft);
    }

    .option {
      display: flex;
      flex: 1 1 auto;
      align-items: baseline;
      gap: var(--space-3);
      min-width: 0;
      min-height: var(--icon-button-size);
      padding: var(--space-3);
      cursor: pointer;
    }

    .label {
      font-weight: var(--weight-medium);
    }

    .label,
    .detail {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .detail {
      color: var(--color-text-muted);
      font-size: var(--text-14);
    }

    .copy {
      display: grid;
      flex: none;
      place-items: center;
      width: var(--icon-button-size);
      height: var(--icon-button-size);
      margin-right: var(--space-1);
      padding: 0;
      background: transparent;
      border: 0;
      border-radius: 50%;
      color: var(--color-primary-text);
    }

    .empty,
    .hint {
      padding: var(--space-4) var(--space-5);
      color: var(--color-text-muted);
      font-size: var(--text-14);
    }

    .hint {
      border-top: 1px solid var(--color-border);
    }
  `,
  template: `
    <div class="field">
      <pp-icon name="search" />
      <input
        data-autofocus
        type="text"
        role="combobox"
        aria-label="Cerca password, azioni o pagine"
        aria-expanded="true"
        aria-controls="pp-palette-list"
        aria-autocomplete="list"
        autocomplete="off"
        spellcheck="false"
        placeholder="Cerca password, azioni o pagine"
        [attr.aria-activedescendant]="options().length ? 'pp-option-' + active() : null"
        [value]="query()"
        (input)="search($event)"
        (keydown)="onKeydown($event)"
      />
    </div>

    <div class="list" id="pp-palette-list" role="listbox" aria-label="Risultati">
      @for (group of groups(); track group.name) {
        <div role="group" [attr.aria-label]="group.name">
          <p class="group-name" aria-hidden="true">{{ group.name }}</p>
          @for (option of group.options; track option.index) {
            <div class="line" [class.line--active]="active() === option.index">
              <div
                class="option"
                role="option"
                [id]="'pp-option-' + option.index"
                [attr.aria-selected]="active() === option.index"
                (pointermove)="active.set(option.index)"
                (click)="choose(option.result)"
              >
                <span class="label">{{ option.label }}</span>
                <span class="detail">{{ option.detail }}</span>
              </div>
              @if (option.item; as item) {
                <button
                  type="button"
                  class="copy"
                  tabindex="-1"
                  [attr.aria-label]="'Copia la password di ' + item.nomePassword"
                  (click)="choose({ type: 'copy', item })"
                >
                  <pp-icon name="copy" />
                </button>
              }
            </div>
          }
        </div>
      }
    </div>

    @if (options().length === 0) {
      <p class="empty" role="status">Nessun risultato.</p>
    }
    <p class="hint">Invio apre · ⌘ o Ctrl + Invio copia la password · Esc chiude</p>
  `,
})
export class CommandPalette {
  private readonly data = inject<PaletteData>(DIALOG_DATA);
  private readonly ref = inject<DialogRef<PaletteResult>>(DialogRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly query = signal('');
  protected readonly active = signal(0);

  // Senza elenco restano azioni e pagine.
  private readonly passwords = toSignal(
    this.data.passwords.pipe(catchError(() => of<PasswordDto[]>([]))),
    { initialValue: [] },
  );

  protected readonly groups = computed<Group[]>(() => {
    let index = 0;
    const found: Group = {
      name: 'Password',
      options: searchPasswords(this.passwords(), this.query()).map((item) => ({
        index: index++,
        label: item.nomePassword,
        detail: item.username,
        result: { type: 'edit', item },
        item,
      })),
    };
    const commands = searchCommands(this.query());
    const group = (name: 'Azioni' | 'Vai a'): Group => ({
      name,
      options: commands
        .filter((command) => command.group === name)
        .map((command) => ({
          index: index++,
          label: command.label,
          detail: '',
          result: command.result,
          item: null,
        })),
    });
    return [found, group('Azioni'), group('Vai a')].filter((entry) => entry.options.length > 0);
  });

  protected readonly options = computed(() => this.groups().flatMap((group) => group.options));

  protected search(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
    this.active.set(0);
  }

  protected choose(result: PaletteResult): void {
    this.ref.close(result);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const count = this.options().length;
    if (count === 0) {
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      this.active.set((this.active() + step + count) % count);
      afterNextRender(
        () =>
          this.host.nativeElement
            .querySelector('.line--active')
            ?.scrollIntoView?.({ block: 'nearest' }),
        { injector: this.injector },
      );
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const option = this.options()[this.active()];
      if (!option) {
        return;
      }
      const copy = (event.metaKey || event.ctrlKey) && option.item;
      this.choose(copy ? { type: 'copy', item: option.item! } : option.result);
    }
  }
}
