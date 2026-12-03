# Pubblicare YouPass

Database su **Supabase** (PostgreSQL), applicazione su **Fly.io**: un solo container che serve
sito e API sullo stesso indirizzo. Supabase non esegue applicazioni Java e non ospita siti
statici, per questo servono due fornitori.

## 0. Prima di aprire al pubblico

Le istruzioni qui sotto mettono il servizio in rete. Prima di invitare estranei:

- [ ] **Privacy e termini**: quelli in `/privacy` e `/termini` sono bozze, non un parere
      legale. Falli rivedere da chi se ne intende.
- [ ] **Accordi sul trattamento dei dati** (DPA) accettati con Supabase, Fly.io e il fornitore
      di posta; registro dei trattamenti compilato (art. 30 GDPR).
- [ ] **Revisione di sicurezza indipendente**, soprattutto della cifratura nel browser. Finché
      manca, dillo agli utenti e tieni il servizio per poche persone.
- [ ] **Nome e dominio**: `youpass.app` risulta già in uso da altri (dicembre 2026). Scegli
      un dominio libero e cerca il nome su [TMview](https://www.tmdn.org/tmview/) prima di
      spenderci dei soldi. Nel codice restano `propass` gli identificatori interni (schema del
      database, formato dei backup, cifratura): non vanno cambiati.
- [ ] **Verifica in due passaggi** attiva su GitHub, Supabase, Fly.io, registrar del dominio
      e fornitore di posta: chi entra in uno di questi può compromettere il servizio.
- [ ] Su GitHub, *Settings → Code security*: attiva *Private vulnerability reporting* (lo
      cita [`SECURITY.md`](../SECURITY.md)), *Secret scanning* e *Push protection*.

## 1. Che cosa serve

| Cosa | A che serve | Costo indicativo (dicembre 2026, da ricontrollare) |
|---|---|---|
| Supabase, piano Pro | database con backup giornalieri | 25 $/mese |
| Fly.io, 1 macchina da 1 GB | applicazione | circa 6–7 $/mese |
| Un dominio tuo | indirizzo del sito e mittente delle email | 10–20 €/anno |
| Fornitore SMTP | email di verifica e avvisi | spesso gratis a bassi volumi |

Il piano gratuito di Supabase va bene per provare, non per il pubblico: il progetto viene messo
in pausa dopo una settimana senza attività e non ha i backup giornalieri.

Sul tuo computer: Docker, [`flyctl`](https://fly.io/docs/flyctl/install/) e `openssl`.

## 2. Dominio

Per provare basta l'indirizzo gratuito `https://<nome-app>.fly.dev`. Per le email serve però un
dominio che controlli: senza, i messaggi finiscono nella posta indesiderata o non partono.
Il dominio non è scritto nel codice: si imposta con `APP_URL` e `APP_EMAIL_MITTENTE`.

## 3. Database su Supabase

1. Crea un progetto nella regione **Central EU (Frankfurt)**. Salva la password di `postgres`
   nel tuo gestore di password: l'applicazione non la usa.
2. **Disattiva la Data API** nelle impostazioni del progetto: YouPass non la usa. Le chiavi
   `anon` e `service_role` non vanno messe da nessuna parte.
3. In *Database → Settings* attiva **Enforce SSL**.
4. Apri l'*SQL Editor*, incolla [`deploy/supabase-setup.sql`](../deploy/supabase-setup.sql)
   sostituendo la password segnaposto (generala con `openssl rand -hex 24`) ed eseguilo. Non
   salvare la query con la password dentro. Crea l'utente `propass_app`, che possiede solo lo
   schema `propass`.
5. Scarica il certificato del database (*Database → Settings → SSL Configuration*) e salvalo
   come `deploy/certs/supabase.crt`. È pubblico.
6. Da *Connect → Session pooler* annota l'**host** (porta 5432). Il nome utente da usare è
   `propass_app.<riferimento del progetto>`. Non usare la connessione diretta (è solo IPv6) né
   il *transaction pooler* (porta 6543).

Le tabelle le crea l'applicazione al primo avvio (Flyway).

## 4. Posta

1. Apri un account presso un fornitore SMTP (meglio se con dati in UE, per esempio Brevo).
2. Verifica il tuo dominio e aggiungi nel DNS i record **SPF** e **DKIM** che ti indica, più un
   record **DMARC**, per esempio `_dmarc  TXT  "v=DMARC1; p=quarantine"`.
3. **Disattiva il tracciamento di clic e aperture**: riscriverebbe i link di verifica, che
   contengono un codice riservato.
4. Annota host, porta (587, con STARTTLS), utente e password SMTP.

## 5. Segreti

```bash
cp deploy/env.produzione.example deploy/env.produzione   # ignorato da git
openssl rand -base64 32                                  # per APP_ENCRYPTION_KEY
```

Compila il file. `APP_URL` all'inizio è `https://<nome-app>.fly.dev`. `APP_TITOLARE` e
`APP_CONTATTO` compaiono nell'informativa: usa un indirizzo dedicato.

> **`APP_ENCRYPTION_KEY` va conservata per sempre**, in un posto sicuro e separato dai backup
> del database. Cifra i segreti della verifica in due passaggi: se la perdi o la cambi, chi
> l'ha attivata non entra più con il codice del telefono.

## 6. Primo rilascio su Fly.io

Scegli un nome libero e scrivilo in `app = "…"` dentro [`fly.toml`](../fly.toml).

```bash
fly auth login
fly apps create <nome-app>
fly secrets import < deploy/env.produzione
fly deploy --ha=false
```

**Una sola macchina**: sessioni e limiti ai tentativi stanno in memoria. Controlla con
`fly status`; se ne vedi due, `fly scale count 1`.

Se manca un'impostazione indispensabile l'applicazione **non parte** e lo dice nei log
(`fly logs`).

## 7. Collegare il dominio

```bash
fly ips list
fly certs add <dominio>
fly certs show <dominio>     # i record DNS da creare presso il registrar
fly secrets set APP_URL=https://<dominio>
```

Aggiorna anche `APP_URL` in `deploy/env.produzione`. Il sito invia HSTS con
`includeSubDomains`: se lo metti sul dominio principale, tutti i sottodomini dovranno usare
HTTPS.

## 8. Controlli dopo la pubblicazione

- [ ] `curl https://<sito>/actuator/health` risponde `{"status":"UP",…}`.
- [ ] `curl -I https://<sito>/` mostra `content-security-policy` e `strict-transport-security`.
- [ ] Registrazione completa con un indirizzo vero: l'email arriva (non nello spam), il link
      porta al tuo dominio, l'accesso funziona.
- [ ] **Importante**: nella pagina **Attività** compare il tuo indirizzo IP pubblico. Se vedi
      un indirizzo interno o di Fly, i limiti per indirizzo contano tutti i visitatori come uno
      solo: va impostato `SERVER_TOMCAT_REMOTEIP_INTERNALPROXIES` con un'espressione regolare
      che comprenda l'indirizzo del proxy. Questo punto non si può provare in locale.
- [ ] Nell'SQL Editor, `select tablename from pg_tables where schemaname = 'public';` non
      elenca tabelle di YouPass.
- [ ] Recupero con la chiave, verifica in due passaggi, importazione ed esportazione.

## 9. Gestione

### Backup

Supabase Pro conserva una copia al giorno per 7 giorni. Tienine anche una tua, cifrata:

```bash
PGHOST=<host del session pooler> PGUSER=propass_app.<riferimento> ./scripts/backup-database.sh
```

**Prova il ripristino** almeno una volta: una copia mai riletta non è una copia.

```bash
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in <file>.dump.enc -out propass.dump
docker run -d --name propass-ripristino -e POSTGRES_PASSWORD=prova postgres:17-alpine
sleep 10
docker cp propass.dump propass-ripristino:/tmp/
docker exec propass-ripristino pg_restore -U postgres -d postgres --no-owner /tmp/propass.dump
docker exec propass-ripristino psql -U postgres -c 'select count(*) from propass.account'
docker rm -f propass-ripristino && rm propass.dump
```

### Controllo

Registra `https://<sito>/actuator/health` in un servizio di monitoraggio che ti avvisi se non
risponde (comprende il database). I log sono in `fly logs`.

### Aggiornamenti

La CI di GitHub esegue test, build e controllo delle dipendenze a ogni push; Dependabot propone
gli aggiornamenti. Non pubblica nulla da sola.

```bash
fly deploy --ha=false
```

- Ogni rilascio disconnette tutti (le sessioni sono in memoria).
- Se il rilascio contiene una nuova migrazione (`V2__…sql`), fai prima un backup.
- Per tornare indietro: `fly releases --image`, poi `fly deploy --image <immagine> --ha=false`.
  Non basta se nel frattempo è cambiato lo schema del database.

### Richieste degli utenti

Esportazione ed eliminazione dell'account le fa l'utente da solo. Per cancellarne uno a mano
(abuso, richiesta scritta di cui hai verificato la provenienza), nell'SQL Editor:

```sql
delete from propass.account where email = 'indirizzo@in.minuscolo';
```

Chi perde sia la password principale sia la chiave di recupero **non può essere aiutato**.

### Se qualcosa va storto

| Situazione | Primo intervento |
|---|---|
| Registrazioni abusive | `fly secrets set APP_REGISTRAZIONI_APERTE=false` |
| Servizio da spegnere subito | `fly scale count 0` (per riaccendere: `fly scale count 1`) |
| Password del database esposta | nell'SQL Editor `ALTER ROLE propass_app PASSWORD '…';`, poi `fly secrets set DATABASE_PASSWORD=…` |
| Password SMTP esposta | revocala dal fornitore e impostane una nuova |
| Accesso non autorizzato ai dati | spegni, conserva i log, ruota i segreti. Una violazione di dati personali va notificata al Garante **entro 72 ore** (art. 33 GDPR) e, se il rischio è alto, agli interessati |

Non cambiare `APP_ENCRYPTION_KEY` per reazione: leggi il riquadro del punto 5.

## Spostare i tuoi dati dalla versione con MySQL

La nuova versione parte con un database vuoto. Le password salvate nella versione precedente
(commit `8cb5c77`, MySQL) si portano con un **backup cifrato**. Dalla radice del progetto:

1. Copia del database vecchio, prima di tutto:

   ```bash
   docker start propass-mysql
   docker exec propass-mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysqldump -u"$MYSQL_USER" \
     --single-transaction --no-tablespaces "$MYSQL_DATABASE"' > ~/propass-dump.sql
   ```

2. La versione vecchia in una cartella a parte, con il tuo `.env`:

   ```bash
   git worktree add ../YouPass-vecchio 8cb5c77
   cp backend-springboot/pass/.env ../YouPass-vecchio/backend-springboot/pass/.env
   ```

3. Fermata la versione nuova (usa le stesse porte), avvia la vecchia: `./mvnw spring-boot:run`
   in `../YouPass-vecchio/backend-springboot/pass`, `npm install && npm start` in
   `../YouPass-vecchio/frontend-angular`.
4. Accedi. Se si apre la pagina di conversione, completala (**non si annulla**) e salva la
   chiave di recupero.
5. *Importa ed esporta → Backup cifrato*: scarica il file `.json`.
6. Nella versione nuova registrati e importa quel file.

Passano le password con note, cartelle, etichette, preferite e cronologia. **Non passano**:
cestino, registro attività, foto del profilo, regole e preferenze, verifica in due passaggi
(da riattivare).

7. Verificato che c'è tutto, elimina la cartella (contiene una copia del `.env`) con
   `git worktree remove --force ../YouPass-vecchio`, e conserva o cancella con cura il dump.

## Limiti di questa configurazione

- Una sola macchina: nessuna ridondanza, e per scalare in orizzontale andrebbero spostati
  sessioni e limiti fuori dalla memoria.
- Non c'è un pannello di amministrazione.
- Chi controlla il server potrebbe distribuire un frontend alterato: la cifratura nel browser
  protegge i dati salvati, non da un server ostile.
- La foto del profilo e l'indirizzo email non sono cifrati nel browser.
