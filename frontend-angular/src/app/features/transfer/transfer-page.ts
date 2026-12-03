import { ChangeDetectionStrategy, Component } from '@angular/core';

import { Icon } from '../../shared/ui/icon';
import { PageHero } from '../../shared/ui/page-hero';
import { ExportSection } from './export-section';
import { ImportSection } from './import-section';

@Component({
  selector: 'pp-transfer-page',
  imports: [Icon, PageHero, ImportSection, ExportSection],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './transfer-page.css',
  template: `
    <pp-page-hero
      title="Importa ed esporta"
      subtitle="I file si leggono e si creano qui, nel tuo browser."
    />

    <div class="pp-wrap body">
      <section class="pp-card setting" aria-labelledby="import-title">
        <header class="setting-head">
          <span class="setting-mark"><pp-icon name="upload" [size]="24" /></span>
          <div>
            <h2 id="import-title" class="section-title">Importa</h2>
            <p class="text">
              Da un file Excel o CSV, anche esportato da un altro gestore. Prima vedi un'anteprima.
            </p>
          </div>
        </header>
        <pp-import-section />
      </section>

      <section class="pp-card setting" aria-labelledby="export-title">
        <header class="setting-head">
          <span class="setting-mark"><pp-icon name="download" [size]="24" /></span>
          <div>
            <h2 id="export-title" class="section-title">Esporta</h2>
            <p class="text">Una copia di tutte le tue password, da conservare o portare altrove.</p>
          </div>
        </header>
        <pp-export-section />
      </section>
    </div>
  `,
})
export class TransferPage {}
