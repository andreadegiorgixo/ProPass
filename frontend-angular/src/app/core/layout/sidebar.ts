import { DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { Icon, IconName } from '../../shared/ui/icon';
import { IconButton } from '../../shared/ui/icon-button';
import { Logo } from '../../shared/ui/logo';

interface NavItem {
  path: string;
  label: string;
  icon: IconName;
}

/**
 * La gestione delle password è la prima voce, ed è anche la pagina che si apre entrando.
 * Account e Impostazioni non sono qui: stanno nel menu dell'account, in alto a destra.
 */
const GROUPS: readonly { title: string; items: readonly NavItem[] }[] = [
  {
    title: 'Menu principale',
    items: [
      { path: '/vault', label: 'Password', icon: 'key' },
      { path: '/panoramica', label: 'Panoramica', icon: 'dashboard' },
      { path: '/generatore', label: 'Generatore', icon: 'sparkles' },
      { path: '/sicurezza', label: 'Sicurezza', icon: 'shield' },
      { path: '/importa-esporta', label: 'Importa ed esporta', icon: 'sheet' },
      { path: '/cestino', label: 'Cestino', icon: 'trash' },
    ],
  },
  {
    title: 'Altro',
    items: [
      { path: '/regole', label: 'Regole', icon: 'rules' },
      { path: '/attivita', label: 'Attività', icon: 'history' },
    ],
  },
];

/** Menu laterale. Sugli schermi stretti lo stesso componente si apre come cassetto. */
@Component({
  selector: 'pp-sidebar',
  imports: [RouterLink, RouterLinkActive, Icon, IconButton, Logo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--space-6);
      padding: 0 var(--space-5) var(--space-8);
      background: var(--color-primary);
      color: var(--color-on-primary);
    }

    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-3);
      min-height: var(--header-height);
    }

    .home {
      display: inline-flex;
      border-radius: var(--radius-field);
      color: var(--color-on-primary);
      text-decoration: none;
    }

    .head button {
      color: var(--color-on-primary);
    }

    .head button:hover {
      background: rgb(255 255 255 / 0.14);
    }

    .home:focus-visible,
    .head button:focus-visible,
    .link:focus-visible {
      outline-color: var(--color-accent);
    }

    nav {
      display: flex;
      flex-direction: column;
      gap: var(--space-6);
    }

    .group {
      margin-bottom: var(--space-3);
      color: var(--color-on-primary-muted);
      font-size: var(--text-14);
      font-weight: var(--weight-medium);
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }

    ul {
      display: flex;
      flex-direction: column;
      gap: var(--space-1);
    }

    .link {
      display: flex;
      align-items: center;
      gap: var(--space-4);
      min-height: 3.25rem;
      padding: 0 var(--space-4);
      border-radius: 10px;
      color: var(--color-on-primary);
      font-weight: var(--weight-medium);
      text-decoration: none;
      transition:
        background-color var(--motion-fast),
        color var(--motion-fast);
    }

    @media (hover: hover) {
      .link:hover:not(.active) {
        background: rgb(255 255 255 / 0.14);
        color: var(--color-on-primary);
      }
    }

    .link.active {
      background: var(--color-bg);
      color: var(--color-primary-text);
    }

    .link:focus-visible {
      outline-offset: -3px;
    }
  `,
  template: `
    <div class="head">
      <a class="home" routerLink="/vault" aria-label="ProPass, le tue password" (click)="close()">
        <pp-logo [inverse]="true" />
      </a>
      @if (drawer) {
        <button ppIconButton type="button" label="Chiudi il menu" (click)="close()">
          <pp-icon name="x" />
        </button>
      }
    </div>

    <nav aria-label="Sezioni">
      @for (group of groups; track group.title) {
        <div>
          <p class="group" aria-hidden="true">{{ group.title }}</p>
          <ul [attr.aria-label]="group.title">
            @for (item of group.items; track item.path) {
              <li>
                <a
                  class="link"
                  [routerLink]="item.path"
                  routerLinkActive="active"
                  ariaCurrentWhenActive="page"
                  (click)="close()"
                >
                  <pp-icon [name]="item.icon" [size]="22" />
                  {{ item.label }}
                </a>
              </li>
            }
          </ul>
        </div>
      }
    </nav>
  `,
})
export class Sidebar {
  /** Presente solo quando il menu è aperto come cassetto. */
  protected readonly drawer = inject(DialogRef, { optional: true });
  protected readonly groups = GROUPS;

  protected close(): void {
    this.drawer?.close();
  }
}
