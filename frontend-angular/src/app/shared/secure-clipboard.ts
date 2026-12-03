import { Clipboard } from '@angular/cdk/clipboard';
import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

import { ToastService } from './ui/toast';

export const CLIPBOARD_SECONDS = 30;

/**
 * Copia dei segreti: dopo qualche secondo gli appunti vengono svuotati. Il browser lo permette
 * solo con la pagina in primo piano, quindi se serve si riprova appena torna il focus.
 */
@Injectable({ providedIn: 'root' })
export class SecureClipboard {
  private readonly clipboard = inject(Clipboard);
  private readonly toast = inject(ToastService);
  private readonly window = inject(DOCUMENT).defaultView;

  readonly seconds = signal(CLIPBOARD_SECONDS);

  private timer: ReturnType<typeof setTimeout> | undefined;
  private pending = false;

  /** `copied` è la frase di conferma, per esempio "Password copiata". */
  copy(value: string, copied = 'Password copiata'): boolean {
    if (!this.clipboard.copy(value)) {
      this.toast.error('Non è stato possibile copiare negli appunti.');
      return false;
    }
    clearTimeout(this.timer);
    this.pending = true;
    this.timer = setTimeout(() => void this.wipe(), this.seconds() * 1000);
    this.toast.success(`${copied}. Appunti svuotati tra ${this.seconds()} s.`);
    return true;
  }

  /** Svuota subito, se c'è ancora un segreto copiato da qui (uscita, blocco). */
  flush(): void {
    clearTimeout(this.timer);
    if (this.pending) {
      void this.wipe();
    }
  }

  private async wipe(): Promise<void> {
    try {
      await this.window!.navigator.clipboard.writeText('');
      this.pending = false;
      this.toast.success('Appunti svuotati');
    } catch {
      this.window?.addEventListener('focus', () => void (this.pending && this.wipe()), {
        once: true,
      });
    }
  }
}
