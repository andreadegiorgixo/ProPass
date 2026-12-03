import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject } from '@angular/core';

import { PreferencesService } from '../preferences/preferences-service';
import { SessionService } from '../session/session-service';

const ACTIVITY = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const;
const CHECK_MS = 5000;

/**
 * Blocco manuale e per inattività. Conta il tempo dell'orologio, non quello dei timer, così scatta
 * anche al risveglio del computer. Le schede aperte si avvisano tra loro: chi lavora in una non
 * viene bloccato da un'altra ferma, e bloccando una si bloccano tutte.
 */
@Injectable()
export class SessionLock {
  private readonly session = inject(SessionService);
  private readonly preferences = inject(PreferencesService);
  private readonly channel =
    typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('propass-blocco');

  private last = Date.now();
  private announced = 0;

  constructor() {
    const document = inject(DOCUMENT);
    const window = document.defaultView!;
    const touch = () => this.touch();
    const check = () => this.check();

    for (const name of ACTIVITY) {
      window.addEventListener(name, touch, { passive: true, capture: true });
    }
    document.addEventListener('visibilitychange', check);
    const timer = setInterval(check, CHECK_MS);
    if (this.channel) {
      this.channel.onmessage = ({ data }) => {
        if (data === 'blocca') {
          this.session.markLocked();
        } else {
          this.last = Date.now();
        }
      };
    }

    inject(DestroyRef).onDestroy(() => {
      for (const name of ACTIVITY) {
        window.removeEventListener(name, touch, { capture: true });
      }
      document.removeEventListener('visibilitychange', check);
      clearInterval(timer);
      this.channel?.close();
    });
  }

  lockNow(): void {
    this.channel?.postMessage('blocca');
    this.session.lock();
  }

  private touch(): void {
    // Prima si controlla: il primo tocco dopo una lunga assenza non deve "salvare" la sessione.
    this.check();
    this.last = Date.now();
    if (this.last - this.announced >= CHECK_MS) {
      this.announced = this.last;
      this.channel?.postMessage('attivo');
    }
  }

  private check(): void {
    if (Date.now() - this.last >= this.preferences.settings().autoLockMinutes * 60_000) {
      this.lockNow();
    }
  }
}
