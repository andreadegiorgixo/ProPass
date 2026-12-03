import { ChangeDetectionStrategy, Component } from '@angular/core';

import { publicInfo } from '../../core/api/info-api';
import { LegalLayout } from './legal-layout';

/**
 * Informativa sul trattamento dei dati (artt. 13-14 GDPR). Descrive ciò che il codice fa
 * davvero: se cambia il trattamento o un fornitore, va aggiornata insieme.
 */
@Component({
  selector: 'pp-privacy-page',
  imports: [LegalLayout],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <pp-legal-layout title="Informativa sulla privacy">
      <h2>Chi tratta i tuoi dati</h2>
      <p>
        Il titolare del trattamento è
        <strong>{{ info()?.titolare || 'il gestore di questo servizio' }}</strong
        >{{ info()?.indirizzo ? ', ' + info()?.indirizzo : '' }}.
        @if (info()?.contatto; as contact) {
          Per qualsiasi richiesta scrivi a <a [href]="'mailto:' + contact">{{ contact }}</a
          >.
        }
      </p>

      <h2>Che cosa non possiamo leggere</h2>
      <p>
        Le password, i nomi, gli indirizzi, gli utenti e le note che salvi, e le tue preferenze,
        vengono cifrati nel tuo browser prima di partire. La password principale e la chiave di
        recupero non vengono mai inviate: il server riceve solo valori ricavati da esse, di cui
        conserva un'impronta. Per questo non possiamo recuperare i tuoi dati se perdi entrambe.
      </p>

      <h2>Che cosa trattiamo</h2>
      <ul>
        <li>Username, indirizzo email e data di creazione dell'account.</li>
        <li>
          La foto del profilo e il colore scelto, se li imposti: la foto <strong>non</strong> è
          cifrata nel browser.
        </li>
        <li>
          Il registro delle attività dell'account (accessi, modifiche, esportazioni) con data,
          browser, sistema operativo e indirizzo IP, per 180 giorni. Lo vedi nella pagina Attività.
        </li>
        <li>
          Le sessioni aperte (browser, sistema operativo, indirizzo IP), finché restano aperte.
        </li>
        <li>
          Informazioni di servizio sulle voci: quante sono, quando sono state create, modificate o
          cestinate. Il cestino si svuota dopo 30 giorni.
        </li>
        <li>I registri tecnici del fornitore di hosting, che possono contenere l'indirizzo IP.</li>
      </ul>

      <h2>Perché e su quale base</h2>
      <ul>
        <li>Per fornirti il servizio che hai chiesto (art. 6, par. 1, lett. b del GDPR).</li>
        <li>
          Per proteggere gli account da accessi abusivi: registro attività, limiti ai tentativi,
          avvisi di sicurezza (legittimo interesse, lett. f).
        </li>
      </ul>
      <p>Non facciamo pubblicità, profilazione o vendita di dati.</p>

      <h2>Chi ci aiuta</h2>
      <p>
        Il database è ospitato da Supabase, l'applicazione da un fornitore di hosting e le email
        partono tramite un fornitore di posta: agiscono come responsabili del trattamento. Se un
        fornitore trasferisce dati fuori dallo Spazio economico europeo, lo fa con le garanzie
        previste dal GDPR (decisioni di adeguatezza o clausole contrattuali standard).
      </p>
      <p>
        Quando controlli se una password compare in violazioni note, il browser invia a Have I Been
        Pwned (api.pwnedpasswords.com) solo i primi 5 caratteri di un'impronta della password. Il
        servizio vede il tuo indirizzo IP, ma non può risalire alla password.
      </p>

      <h2>Per quanto tempo</h2>
      <ul>
        <li>I dati dell'account restano finché lo elimini.</li>
        <li>Un account mai confermato viene cancellato dopo 24 ore.</li>
        <li>
          Dopo l'eliminazione, copie di sicurezza del database possono restare ancora per alcuni
          giorni, fino alla loro normale rotazione.
        </li>
      </ul>

      <h2>Cookie</h2>
      <p>
        Usiamo solo due cookie tecnici: quello della sessione e quello che protegge dalle richieste
        falsificate (XSRF-TOKEN). Non servono consenso né banner. Non salviamo dati nella memoria
        permanente del browser.
      </p>

      <h2>I tuoi diritti</h2>
      <p>
        Puoi accedere ai tuoi dati, correggerli, esportarli dalla pagina "Importa ed esporta" ed
        eliminare l'account dalla pagina Account. Puoi anche chiedere la limitazione del
        trattamento, opporti, e presentare reclamo al
        <a href="https://www.garanteprivacy.it" rel="noopener noreferrer" target="_blank"
          >Garante per la protezione dei dati personali</a
        >.
      </p>

      <h2>Età</h2>
      <p>Il servizio è riservato a chi ha almeno 14 anni.</p>
    </pp-legal-layout>
  `,
})
export class PrivacyPage {
  protected readonly info = publicInfo();
}
