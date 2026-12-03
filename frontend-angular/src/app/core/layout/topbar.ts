import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { ConnectedPosition } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';

import { Avatar } from '../../shared/ui/avatar';
import { Icon } from '../../shared/ui/icon';
import { Logo } from '../../shared/ui/logo';
import { ToastService } from '../../shared/ui/toast';
import { avatarImageUrl } from '../api/avatar-api';
import { SessionService } from '../session/session-service';
import { ShellCommands } from './shell-commands';

@Component({
  selector: 'pp-topbar',
  imports: [RouterLink, RouterLinkActive, CdkMenu, CdkMenuItem, CdkMenuTrigger, Logo, Icon, Avatar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    /* La barra e la testata della pagina sono dello stesso viola: sembrano un solo blocco. */
    :host {
      display: block;
      background: var(--color-primary);
      color: var(--color-on-primary);
    }

    /* Sul telefono le sezioni stanno su una seconda riga, che scorre di lato. */
    .inner {
      display: grid;
      grid-template-columns: auto 1fr auto;
      grid-template-areas: 'home . account' 'nav nav nav';
      align-items: center;
      column-gap: var(--space-4);
      min-height: 4.5rem;
    }

    .home {
      grid-area: home;
    }

    .tools {
      display: flex;
      grid-area: account;
      align-items: center;
      gap: var(--space-1);
    }

    .search {
      display: grid;
      place-items: center;
      width: var(--icon-button-size);
      height: var(--icon-button-size);
      padding: 0;
      background: transparent;
      border: 0;
      border-radius: 50%;
      color: var(--color-on-primary);
    }

    .search:focus-visible {
      outline-color: var(--color-accent);
    }

    @media (hover: hover) {
      .search:hover {
        background: rgb(255 255 255 / 0.14);
      }
    }

    .nav {
      grid-area: nav;
      display: flex;
      gap: var(--space-1);
      min-width: 0;
      padding-block: var(--space-1) var(--space-2);
      overflow-x: auto;
      scrollbar-width: none;
    }

    @media (min-width: 52rem) {
      .inner {
        grid-template-areas: 'home nav account';
      }

      .nav {
        padding-block: var(--space-1);
      }
    }

    .nav a {
      display: inline-flex;
      flex: none;
      align-items: center;
      min-height: var(--icon-button-size);
      padding: 0 var(--space-4);
      border-radius: var(--radius-pill);
      color: var(--color-on-primary);
      font-weight: var(--weight-medium);
      text-decoration: none;
      transition:
        background-color var(--motion-fast),
        color var(--motion-fast);
    }

    @media (hover: hover) {
      .nav a:hover:not(.active) {
        background: rgb(255 255 255 / 0.14);
        color: var(--color-on-primary);
      }
    }

    .nav a.active {
      background: var(--color-bg);
      color: var(--color-primary-text);
    }

    .nav a:focus-visible {
      outline-color: var(--color-accent);
      outline-offset: -3px;
    }

    .home {
      display: inline-flex;
      border-radius: var(--radius-field);
      color: var(--color-on-primary);
      text-decoration: none;
    }

    .home:focus-visible,
    .account:focus-visible {
      outline-color: var(--color-accent);
    }

    .account {
      display: inline-flex;
      align-items: center;
      gap: var(--space-2);
      min-height: var(--icon-button-size);
      padding: 0 var(--space-3) 0 var(--space-1);
      background: transparent;
      border: 0;
      border-radius: var(--radius-pill);
      color: var(--color-on-primary);
      font-weight: var(--weight-medium);
      touch-action: manipulation;
      transition: background-color var(--motion-fast);
    }

    @media (hover: hover) {
      .account:hover {
        background: rgb(255 255 255 / 0.14);
      }
    }

    /* Sotto i 480px resta solo l'iniziale; il nome resta per gli screen reader. */
    .name {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }

    @media (min-width: 30rem) {
      .name {
        position: static;
        width: auto;
        height: auto;
        overflow: visible;
        clip-path: none;
      }
    }
  `,
  template: `
    <header class="inner pp-wrap">
      <a class="home" routerLink="/vault" aria-label="ProPass, le tue password">
        <pp-logo [inverse]="true" [compact]="true" />
      </a>

      <nav class="nav" aria-label="Sezioni">
        @for (section of sections; track section.path) {
          <a [routerLink]="section.path" routerLinkActive="active" ariaCurrentWhenActive="page">
            {{ section.label }}
          </a>
        }
      </nav>

      <div class="tools">
        <button
          type="button"
          class="search"
          aria-label="Cerca e comandi"
          title="Cerca e comandi (⌘K o Ctrl+K)"
          (click)="commands.togglePalette()"
        >
          <pp-icon name="search" />
        </button>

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
        <a class="pp-menu-item" cdkMenuItem routerLink="/attivita">
          <pp-icon name="history" />
          Attività
        </a>
        <a class="pp-menu-item" cdkMenuItem routerLink="/impostazioni">
          <pp-icon name="settings" />
          Impostazioni
        </a>
        <a class="pp-menu-item" cdkMenuItem routerLink="/regole">
          <pp-icon name="rules" />
          Regole di generazione
        </a>
        <a class="pp-menu-item" cdkMenuItem routerLink="/importa-esporta">
          <pp-icon name="sheet" />
          Importa ed esporta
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
  protected readonly commands = inject(ShellCommands);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly username = computed(() => this.session.account()?.username ?? '');
  protected readonly color = computed(() => this.session.account()?.avatarColore);
  protected readonly imageUrl = computed(() => avatarImageUrl(this.session.account()));

  protected readonly sections = [
    { path: '/panoramica', label: 'Panoramica' },
    { path: '/vault', label: 'Password' },
    { path: '/generatore', label: 'Generatore' },
    { path: '/sicurezza', label: 'Sicurezza' },
    { path: '/cestino', label: 'Cestino' },
  ];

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
