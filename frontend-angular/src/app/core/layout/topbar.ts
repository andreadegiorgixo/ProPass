import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { ConnectedPosition } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { Avatar } from '../../shared/ui/avatar';
import { Icon } from '../../shared/ui/icon';
import { IconButton } from '../../shared/ui/icon-button';
import { Mark } from '../../shared/ui/mark';
import { ToastService } from '../../shared/ui/toast';
import { avatarImageUrl } from '../api/avatar-api';
import { SessionService } from '../session/session-service';
import { ShellCommands } from './shell-commands';

/** Barra in alto: saluto, ricerca comandi, tema chiaro o scuro, attività e menu dell'account. */
@Component({
  selector: 'pp-topbar',
  imports: [RouterLink, CdkMenu, CdkMenuItem, CdkMenuTrigger, Icon, IconButton, Mark, Avatar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: block;
      background: var(--color-bg);
      border-bottom: 1px solid var(--color-border);
    }

    .bar {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      min-height: var(--header-height);
      padding-inline: var(--gutter);
    }

    .home {
      display: inline-flex;
      border-radius: var(--radius-field);
      color: var(--color-primary);
    }

    .welcome {
      display: none;
      min-width: 0;
      overflow: hidden;
      font-size: var(--text-24);
      font-weight: var(--weight-medium);
      letter-spacing: var(--tracking-title);
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .tools {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      margin-left: auto;
    }

    .round {
      display: grid;
      place-items: center;
      flex: none;
      width: 3rem;
      height: 3rem;
      padding: 0;
      background: var(--color-surface-muted);
      border: 1px solid var(--color-border);
      border-radius: 50%;
      color: var(--color-text);
    }

    @media (hover: hover) {
      .round:hover {
        background: var(--color-primary-soft);
        color: var(--color-primary-text);
      }
    }

    .theme {
      display: none;
      gap: var(--space-1);
      padding: 2px;
      background: var(--color-surface-muted);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-pill);
    }

    .theme button {
      display: grid;
      place-items: center;
      width: 2.75rem;
      height: 2.75rem;
      padding: 0;
      background: transparent;
      border: 0;
      border-radius: 50%;
      color: var(--color-text);
    }

    .theme button[aria-pressed='true'] {
      background: var(--color-bg);
      box-shadow: var(--shadow-card);
      color: var(--color-primary-text);
    }

    .account {
      display: inline-flex;
      align-items: center;
      gap: var(--space-3);
      min-height: 3rem;
      padding: 0 var(--space-2) 0 0;
      background: transparent;
      border: 0;
      border-radius: var(--radius-pill);
      font-weight: var(--weight-medium);
      touch-action: manipulation;
      transition: background-color var(--motion-fast);
    }

    @media (hover: hover) {
      .account:hover {
        background: var(--color-primary-soft);
      }
    }

    .account pp-avatar {
      --avatar-size: 3rem;
    }

    /* Sugli schermi stretti resta solo l'iniziale; il nome resta per gli screen reader. */
    .name {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }

    @media (min-width: 30rem) {
      .theme {
        display: flex;
      }
    }

    @media (min-width: 52rem) {
      .welcome {
        display: block;
      }

      .name {
        position: static;
        width: auto;
        height: auto;
        max-width: 12rem;
        clip-path: none;
        text-overflow: ellipsis;
      }
    }

    /* Con il menu laterale sempre aperto, bottone del menu e simbolo non servono. */
    @media (min-width: 64rem) {
      .menu,
      .home {
        display: none;
      }
    }
  `,
  template: `
    <header class="bar">
      <button ppIconButton class="menu" type="button" label="Apri il menu" (click)="menu.emit()">
        <pp-icon name="menu" [size]="24" />
      </button>
      <a class="home" routerLink="/vault" aria-label="ProPass, le tue password">
        <pp-mark />
      </a>

      <p class="welcome">Ciao, {{ username() }}! <span aria-hidden="true">👋</span></p>

      <div class="tools">
        <button
          type="button"
          class="round"
          aria-label="Cerca e comandi"
          title="Cerca e comandi (⌘K o Ctrl+K)"
          (click)="commands.togglePalette()"
        >
          <pp-icon name="search" />
        </button>

        <div class="theme" role="group" aria-label="Tema">
          <button
            type="button"
            aria-label="Tema chiaro"
            title="Tema chiaro"
            [attr.aria-pressed]="!dark()"
            (click)="commands.setTheme('light')"
          >
            <pp-icon name="sun" />
          </button>
          <button
            type="button"
            aria-label="Tema scuro"
            title="Tema scuro"
            [attr.aria-pressed]="dark()"
            (click)="commands.setTheme('dark')"
          >
            <pp-icon name="moon" />
          </button>
        </div>

        <a class="round" routerLink="/attivita" aria-label="Attività recente" title="Attività">
          <pp-icon name="bell" />
        </a>

        <!-- Nessun aria-label: il nome accessibile è lo username visibile (WCAG 2.5.3). -->
        <button
          type="button"
          class="account"
          [cdkMenuTriggerFor]="accountMenu"
          [cdkMenuPosition]="menuPosition"
        >
          <pp-avatar [name]="username()" [color]="color()" [src]="imageUrl()" />
          <span class="name">{{ username() }}</span>
          <pp-icon name="chevron-down" [size]="16" />
        </button>
      </div>
    </header>

    <ng-template #accountMenu>
      <div class="pp-menu" cdkMenu aria-label="Account">
        <a class="pp-menu-item" cdkMenuItem routerLink="/account">
          <pp-icon name="user" />
          Account
        </a>
        <a class="pp-menu-item" cdkMenuItem routerLink="/impostazioni">
          <pp-icon name="settings" />
          Impostazioni
        </a>
        <button
          class="pp-menu-item"
          type="button"
          cdkMenuItem
          (cdkMenuItemTriggered)="commands.lock()"
        >
          <pp-icon name="lock" />
          Blocca ora
        </button>
        <button class="pp-menu-item" type="button" cdkMenuItem (cdkMenuItemTriggered)="logout()">
          <pp-icon name="log-out" />
          Esci
        </button>
      </div>
    </ng-template>
  `,
})
export class Topbar {
  readonly menu = output<void>();

  protected readonly commands = inject(ShellCommands);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly username = computed(() => this.session.account()?.username ?? '');
  protected readonly color = computed(() => this.session.account()?.avatarColore);
  protected readonly imageUrl = computed(() => avatarImageUrl(this.session.account()));
  protected readonly dark = computed(() => this.commands.isDark());

  protected readonly menuPosition: ConnectedPosition[] = [
    { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 4 },
  ];

  protected logout(): void {
    this.session.logout().subscribe({
      next: () => void this.router.navigate(['/login']),
      error: () => this.toast.error('Non è stato possibile uscire. Riprova.'),
    });
  }
}
