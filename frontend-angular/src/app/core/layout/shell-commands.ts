import { Dialog, DialogRef } from '@angular/cdk/dialog';
import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';

import {
  CommandPalette,
  PaletteData,
  PaletteResult,
} from '../../features/commands/command-palette';
import { generate, ruleProblem } from '../../features/generator/generator';
import { GeneratorHistory } from '../../features/generator/generator-history';
import { ruleFor } from '../../features/generator/rules';
import { PasswordEditor } from '../../features/vault/password-editor';
import { VaultService } from '../../features/vault/vault-service';
import { overlayOpen } from '../../shared/keyboard';
import { SecureClipboard } from '../../shared/secure-clipboard';
import { ToastService } from '../../shared/ui/toast';
import { errorMessage } from '../api/api-error';
import { PreferencesService } from '../preferences/preferences-service';
import { SessionService } from '../session/session-service';
import { SessionLock } from './session-lock';

/** Le azioni disponibili da qualunque pagina: ricerca comandi, scorciatoie e barra. */
@Injectable()
export class ShellCommands {
  private readonly dialog = inject(Dialog);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly vault = inject(VaultService);
  private readonly editor = inject(PasswordEditor);
  private readonly sessionLock = inject(SessionLock);
  private readonly session = inject(SessionService);
  private readonly preferences = inject(PreferencesService);
  private readonly clipboard = inject(SecureClipboard);
  private readonly history = inject(GeneratorHistory);
  private readonly toast = inject(ToastService);

  private palette: DialogRef<PaletteResult, CommandPalette> | null = null;

  togglePalette(): void {
    if (this.palette) {
      this.palette.close();
      return;
    }
    // Sopra un pannello con modifiche in corso non si apre nulla.
    if (overlayOpen(this.document)) {
      return;
    }
    const ref = this.dialog.open<PaletteResult, PaletteData, CommandPalette>(CommandPalette, {
      data: { passwords: this.vault.listAll() },
      ariaModal: true,
      ariaLabel: 'Cerca e comandi',
      panelClass: ['pp-dialog', 'pp-palette'],
      backdropClass: 'pp-backdrop',
      width: '38rem',
      maxWidth: 'calc(100vw - 1.5rem)',
      autoFocus: '[data-autofocus]',
      restoreFocus: true,
    });
    this.palette = ref;
    ref.closed.subscribe((result) => {
      this.palette = null;
      if (result) {
        this.run(result);
      }
    });
  }

  go(path: string): void {
    void this.router.navigateByUrl(path);
  }

  newPassword(): void {
    this.editor.create().subscribe();
  }

  lock(): void {
    this.sessionLock.lockNow();
  }

  /** Il tema in uso adesso, anche quando l'impostazione è "come il sistema". */
  isDark(): boolean {
    const { theme } = this.preferences.settings();
    return (
      theme === 'dark' ||
      (theme === 'system' &&
        this.document.defaultView!.matchMedia('(prefers-color-scheme: dark)').matches)
    );
  }

  setTheme(theme: 'light' | 'dark'): void {
    this.preferences.saveSettings({ ...this.preferences.settings(), theme }).subscribe({
      error: (error: unknown) =>
        this.toast.error(errorMessage(error, 'Non è stato possibile cambiare tema.')),
    });
  }

  private run(result: PaletteResult): void {
    switch (result.type) {
      case 'edit':
        this.editor.edit(result.item).subscribe();
        break;
      case 'copy':
        this.clipboard.copy(
          result.item.password,
          `Password di ${result.item.nomePassword} copiata`,
        );
        break;
      case 'go':
        this.go(result.path);
        break;
      case 'new':
        this.newPassword();
        break;
      case 'generate':
        void this.generateAndCopy();
        break;
      case 'theme':
        this.setTheme(this.isDark() ? 'light' : 'dark');
        break;
      case 'lock':
        this.lock();
        break;
      case 'logout':
        this.session.logout().subscribe({
          next: () => void this.router.navigate(['/login']),
          error: () => this.toast.error('Non è stato possibile uscire. Riprova.'),
        });
        break;
    }
  }

  private async generateAndCopy(): Promise<void> {
    const rule = ruleFor(this.preferences.rules());
    if (ruleProblem(rule)) {
      this.go('/regole');
      return;
    }
    const words =
      rule.type === 'passphrase'
        ? (await import('../../features/generator/eff-words')).EFF_WORDS
        : [];
    const value = generate(rule, words);
    this.history.add(value);
    this.clipboard.copy(value, 'Password generata e copiata');
  }
}
