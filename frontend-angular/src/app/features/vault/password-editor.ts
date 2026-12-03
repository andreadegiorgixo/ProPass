import { Dialog } from '@angular/cdk/dialog';
import { Overlay } from '@angular/cdk/overlay';
import { Injectable, inject } from '@angular/core';
import { Observable, map, shareReplay, tap } from 'rxjs';

import { PasswordDto } from '../../core/api/models';
import { ToastService } from '../../shared/ui/toast';
import { PasswordPanel, PasswordPanelData, PasswordPanelResult } from './password-panel';
import { VaultService } from './vault-service';

/** Apre il pannello di creazione o modifica, da qualunque pagina della sessione. */
@Injectable()
export class PasswordEditor {
  private readonly dialog = inject(Dialog);
  private readonly overlay = inject(Overlay);
  private readonly vault = inject(VaultService);
  private readonly toast = inject(ToastService);

  /** Emette una volta alla chiusura: true se la password è stata salvata. */
  create(): Observable<boolean> {
    return this.open({
      mode: 'create',
      folders: this.vault.folders(),
      save: (input) => this.vault.create(input),
    });
  }

  edit(item: PasswordDto, options: { generate?: boolean } = {}): Observable<boolean> {
    return this.open({
      mode: 'edit',
      password: item,
      generate: options.generate,
      folders: this.vault.folders(),
      history: () => this.vault.history(item.id),
      save: (input) => this.vault.update(item.id, input),
    });
  }

  private open(data: PasswordPanelData): Observable<boolean> {
    const ref = this.dialog.open<PasswordPanelResult, PasswordPanelData, PasswordPanel>(
      PasswordPanel,
      {
        data,
        role: 'dialog',
        ariaModal: true,
        ariaLabelledBy: 'pp-panel-title',
        panelClass: 'pp-side-panel',
        backdropClass: 'pp-backdrop',
        width: 'min(28rem, 100vw)',
        height: '100%',
        maxWidth: '100vw',
        positionStrategy: this.overlay.position().global().right('0').top('0'),
        // Esc e clic sullo sfondo li gestisce il pannello: con modifiche in corso chiede conferma.
        disableClose: true,
        autoFocus: '[data-autofocus]',
        restoreFocus: true,
      },
    );

    const closed = ref.closed.pipe(
      map((result) => result === 'saved'),
      tap((saved) => saved && this.toast.success('Password salvata')),
      shareReplay(1),
    );
    closed.subscribe();
    return closed;
  }
}
