import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';

import { SecureClipboard } from '../../shared/secure-clipboard';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { IconButton } from '../../shared/ui/icon-button';
import { PageHero } from '../../shared/ui/page-hero';
import { GeneratorHistory } from './generator-history';
import { PasswordGenerator } from './password-generator';

@Component({
  selector: 'pp-generator-page',
  imports: [PageHero, PasswordGenerator, Button, Icon, IconButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .body {
      display: flex;
      flex-direction: column;
      gap: var(--space-6);
      padding-block: var(--space-6) var(--space-16);
    }

    .body > * {
      max-width: 52rem;
    }

    .history-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-4);
    }

    .history-title {
      font-size: var(--text-24);
    }

    .note {
      color: var(--color-text-muted);
      font-size: var(--text-14);
    }

    .entry {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      padding: var(--space-2) 0;
      border-bottom: 1px solid var(--color-border);
    }

    .entry code {
      flex: 1 1 auto;
      min-width: 0;
      font-family: var(--font-password);
      font-size: var(--text-14);
      overflow-wrap: anywhere;
    }
  `,
  template: `
    <pp-page-hero title="Generatore" subtitle="Password nuove, create qui nel tuo browser." />

    <div class="pp-wrap body">
      <div class="pp-card">
        <pp-generator />
      </div>

      @if (history.entries().length > 0) {
        <section class="pp-card" aria-labelledby="history-title">
          <div class="history-head">
            <h2 id="history-title" class="history-title">Copiate di recente</h2>
            <button ppButton variant="ghost" type="button" (click)="clear()">Svuota</button>
          </div>
          <p class="note">Restano solo finché non esci.</p>
          <ul>
            @for (entry of history.entries(); track entry) {
              <li class="entry">
                <code>{{ shown() === entry ? entry : mask }}</code>
                <button
                  ppIconButton
                  type="button"
                  [label]="shown() === entry ? 'Nascondi' : 'Mostra'"
                  [attr.aria-pressed]="shown() === entry"
                  (click)="shown.set(shown() === entry ? '' : entry)"
                >
                  <pp-icon [name]="shown() === entry ? 'eye-off' : 'eye'" />
                </button>
                <button ppIconButton type="button" label="Copia" (click)="copy(entry)">
                  <pp-icon name="copy" />
                </button>
              </li>
            }
          </ul>
        </section>
      }
    </div>
  `,
})
export class GeneratorPage {
  protected readonly history = inject(GeneratorHistory);
  private readonly clipboard = inject(SecureClipboard);

  protected readonly shown = signal('');
  protected readonly mask = '••••••••••••';

  protected copy(value: string): void {
    this.clipboard.copy(value);
  }

  protected clear(): void {
    this.shown.set('');
    this.history.clear();
  }
}
