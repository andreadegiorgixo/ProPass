import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of } from 'rxjs';

import { GoogleConfigApi } from '../../core/api/google-config-api';
import { Icon } from '../../shared/ui/icon';
import { ExportSection } from './export-section';
import { ImportSection } from './import-section';

@Component({
  selector: 'pp-transfer-page',
  imports: [RouterLink, Icon, ImportSection, ExportSection],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './transfer-page.css',
  template: `
    <div class="hero">
      <div class="pp-wrap">
        <a class="back" routerLink="/vault">
          <pp-icon name="arrow-left" [size]="18" />
          Le tue password
        </a>
        <h1 class="title">Importa ed esporta</h1>
        <p class="meta">I file si leggono e si creano qui, nel tuo browser.</p>
      </div>
    </div>

    <div class="pp-wrap body">
      <section class="setting" aria-labelledby="import-title">
        <div>
          <h2 id="import-title" class="section-title">Importa</h2>
          <p class="text">
            Da un foglio, da un altro gestore di password o da un backup di ProPass. Prima vedi
            un'anteprima.
          </p>
        </div>
        <pp-import-section [googleClientId]="googleClientId()" />
      </section>

      <section class="setting" aria-labelledby="export-title">
        <div>
          <h2 id="export-title" class="section-title">Esporta</h2>
          <p class="text">Una copia di tutte le tue password, da conservare o portare altrove.</p>
        </div>
        <pp-export-section [googleClientId]="googleClientId()" />
      </section>
    </div>
  `,
})
export class TransferPage {
  /** Senza risposta il collegamento diretto resta spento: i file funzionano comunque. */
  protected readonly googleClientId = toSignal(
    inject(GoogleConfigApi)
      .read()
      .pipe(
        map((config) => config.clientId),
        catchError(() => of(null)),
      ),
    { initialValue: null },
  );
}
