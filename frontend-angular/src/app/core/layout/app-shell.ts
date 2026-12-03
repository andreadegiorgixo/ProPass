import { Dialog } from '@angular/cdk/dialog';
import { Overlay } from '@angular/cdk/overlay';
import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { GeneratorHistory } from '../../features/generator/generator-history';
import { PasswordEditor } from '../../features/vault/password-editor';
import { VaultService } from '../../features/vault/vault-service';
import { isTyping, overlayOpen } from '../../shared/keyboard';
import { SecureClipboard } from '../../shared/secure-clipboard';
import { PreferencesService } from '../preferences/preferences-service';
import { SessionLock } from './session-lock';
import { ShellCommands } from './shell-commands';
import { Sidebar } from './sidebar';
import { Topbar } from './topbar';

/**
 * Cornice delle pagine con sessione. Il VaultService vive qui, non nella radice: quando la
 * sessione finisce e la cornice viene distrutta, le password in memoria spariscono con lei.
 */
@Component({
  selector: 'pp-app-shell',
  imports: [RouterOutlet, Sidebar, Topbar],
  providers: [VaultService, PasswordEditor, SessionLock, ShellCommands],
  host: { '(document:keydown)': 'onKeydown($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      min-height: 100vh;
      min-height: 100dvh;
    }

    .side {
      display: none;
    }

    .column {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    main {
      flex: 1;
      outline: none;
    }

    @media (min-width: 64rem) {
      :host {
        grid-template-columns: var(--sidebar-width) minmax(0, 1fr);
      }

      /* Il menu resta fermo mentre la pagina scorre. */
      .side {
        display: flex;
        position: sticky;
        top: 0;
        height: 100vh;
        height: 100dvh;
        overflow-y: auto;
      }
    }
  `,
  template: `
    <pp-sidebar class="side" />
    <div class="column">
      <pp-topbar (menu)="openMenu()" />
      <main id="main" tabindex="-1">
        <router-outlet />
      </main>
    </div>
  `,
})
export class AppShell {
  private readonly commands = inject(ShellCommands);
  private readonly document = inject(DOCUMENT);
  private readonly dialog = inject(Dialog);
  private readonly overlay = inject(Overlay);

  constructor() {
    // Va creato con la cornice: da qui parte il conteggio dell'inattività.
    inject(SessionLock);
    const preferences = inject(PreferencesService);
    preferences.load();
    // Le finestre vivono in un overlay fuori dalla pagina: se la cornice sparisce (uscita,
    // sessione scaduta, account eliminato) non devono restare aperte sopra l'accesso.
    const clipboard = inject(SecureClipboard);
    const history = inject(GeneratorHistory);
    inject(DestroyRef).onDestroy(() => {
      this.dialog.closeAll();
      // Uscendo non si lasciano segreti copiati in giro.
      clipboard.flush();
      history.clear();
      preferences.reset();
    });
  }

  /** Il menu laterale come cassetto, sugli schermi stretti. */
  protected openMenu(): void {
    this.dialog.open(Sidebar, {
      ariaModal: true,
      ariaLabel: 'Menu',
      panelClass: 'pp-drawer',
      backdropClass: 'pp-backdrop',
      positionStrategy: this.overlay.position().global().left('0').top('0'),
      width: 'min(19rem, 85vw)',
      height: '100dvh',
      autoFocus: 'first-tabbable',
      restoreFocus: true,
    });
  }

  protected onKeydown(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();
    if ((event.metaKey || event.ctrlKey) && key === 'k') {
      event.preventDefault();
      this.commands.togglePalette();
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented || event.repeat) {
      return;
    }
    if (isTyping(event.target) || overlayOpen(this.document)) {
      return;
    }
    // Dove c'è la ricerca del vault, "/" la mette a fuoco (lo fa la pagina).
    if (key === '/' && this.document.getElementById('vault-search')) {
      return;
    }
    const action = this.keys[key];
    if (action) {
      event.preventDefault();
      action();
    }
  }

  private readonly keys: Record<string, () => void> = {
    '/': () => this.commands.togglePalette(),
    n: () => this.commands.newPassword(),
    g: () => this.commands.go('/generatore'),
    l: () => this.commands.lock(),
  };
}
