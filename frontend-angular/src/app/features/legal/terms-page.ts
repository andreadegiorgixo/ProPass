import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { publicInfo } from '../../core/api/info-api';
import { LegalLayout } from './legal-layout';

@Component({
  selector: 'pp-terms-page',
  imports: [LegalLayout, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <pp-legal-layout title="Termini di servizio">
      <h2>Il servizio</h2>
      <p>
        ProPass conserva le tue password cifrate. È gestito da
        <strong>{{ info()?.titolare || 'il gestore di questo servizio' }}</strong
        >. Creando un account accetti questi termini. Serve avere almeno 14 anni.
      </p>

      <h2>La cosa più importante</h2>
      <p>
        <strong
          >Se perdi sia la password principale sia la chiave di recupero, i tuoi dati non si possono
          recuperare. Nessuno può farlo, nemmeno il gestore.</strong
        >
        Conserva la chiave di recupero fuori dal computer e fai ogni tanto un backup cifrato dalla
        pagina "Importa ed esporta".
      </p>

      <h2>Che cosa ti chiediamo</h2>
      <ul>
        <li>Usare un indirizzo email tuo e tenere riservate le credenziali.</li>
        <li>
          Non usare il servizio per scopi illeciti, non cercare di accedere agli account altrui, non
          sovraccaricare o aggirare le protezioni.
        </li>
        <li>Segnalare al più presto un accesso che non riconosci o una falla di sicurezza.</li>
      </ul>

      <h2>Disponibilità e responsabilità</h2>
      <p>
        Il servizio è offerto così com'è: può interrompersi, cambiare o chiudere. In caso di
        chiusura avviseremo con almeno 30 giorni di anticipo, salvo cause di forza maggiore o di
        sicurezza, perché tu possa esportare i dati. Nei limiti consentiti dalla legge non
        rispondiamo di danni derivanti da perdita delle credenziali, uso del servizio o sue
        interruzioni. Restano fermi i diritti che la legge riconosce ai consumatori.
      </p>

      <h2>Chiusura dell'account</h2>
      <p>
        Puoi eliminare l'account quando vuoi dalla pagina Account. Possiamo sospendere o chiudere
        gli account che violano questi termini.
      </p>

      <h2>Modifiche e legge applicabile</h2>
      <p>
        Se cambiamo i termini in modo rilevante ti avviseremo. Si applica la legge italiana. Il
        trattamento dei dati è descritto nell'<a routerLink="/privacy">informativa sulla privacy</a
        >.
        @if (info()?.contatto; as contact) {
          Contatto: <a [href]="'mailto:' + contact">{{ contact }}</a
          >.
        }
      </p>
    </pp-legal-layout>
  `,
})
export class TermsPage {
  protected readonly info = publicInfo();
}
