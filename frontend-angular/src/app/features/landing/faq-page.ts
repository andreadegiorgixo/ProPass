import { ChangeDetectionStrategy, Component } from '@angular/core';

import { Reveal } from './reveal';

@Component({
  selector: 'pp-faq-page',
  imports: [Reveal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./landing-base.css', './faq-page.css'],
  template: `
    <section class="section">
      <div class="wrap faq">
        <div ppReveal>
          <p class="eyebrow">FAQ</p>
          <h1 class="title">Le domande più comuni</h1>
        </div>
        <div>
          @for (item of faq; track item[0]) {
            <details name="faq" ppReveal>
              <summary>{{ item[0] }}</summary>
              <p>{{ item[1] }}</p>
            </details>
          }
        </div>
      </div>
    </section>
  `,
})
export class FaqPage {
  protected readonly faq = [
    [
      'Potete leggere le mie password?',
      'No. Si cifrano nel tuo browser con chiavi che il server non riceve.',
    ],
    [
      'E se dimentico la password principale?',
      'Rientri con la chiave di recupero. Se perdi entrambe, i dati non si possono recuperare: nessuno può farlo.',
    ],
    [
      'Posso importare le password che ho già?',
      'Sì, da file Excel o CSV, compresi quelli esportati dai browser più diffusi. La lettura avviene sul tuo computer.',
    ],
    [
      'Posso andarmene quando voglio?',
      "Sì. Esporti tutto ed elimini l'account dalle impostazioni.",
    ],
    [
      'È tutto cifrato?',
      'Le voci del vault e le preferenze sì. Email, username e foto del profilo no.',
    ],
    [
      'Come ottengo l’accesso?',
      'Premi "Richiedi l\'accesso": dalla pagina di login puoi creare il tuo account.',
    ],
  ];
}
