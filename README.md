# ProPass

Gestore di password costruito come progetto di studio full stack: **Spring Boot** +
**MySQL** (in Docker) + **Angular**. Il vault si cifra e si decifra **solo nel browser**:
il server conserva blocchi che non sa leggere.

> **Progetto didattico.** La cifratura non è stata sottoposta a revisione indipendente:
> prima di affidargli password vere, tienine una copia altrove.

## Cosa fa

- Registrazione con password principale (almeno 14 caratteri) e **chiave di recupero**,
  accesso, blocco manuale e automatico, recupero dell'accesso.
- Vault: password con cartelle, etichette, preferite, note, cronologia e cestino di 30 giorni.
- Ricerca per nome, username o link e comandi rapidi (⌘/Ctrl+K).
- Generatore di password, passphrase e PIN, con regole per dominio.
- Analisi di sicurezza: deboli, riusate, vecchie, senza secondo fattore, presenti in
  violazioni note (Pwned Passwords, con k-anonimato).
- Account: verifica in due passaggi (TOTP e codici di riserva), dispositivi collegati,
  registro attività, immagine del profilo.
- [Importazione ed esportazione](#importare-ed-esportare): backup cifrato, Excel, CSV e
  Google Fogli.

## Stack

| Livello | Tecnologie |
|---|---|
| Backend | Java 21, Spring Boot 4 (milestone `4.2.0-M2`), Spring Security, Spring Data JPA, MapStruct, Lombok |
| Cifratura nel browser | Web Crypto (AES-256-GCM, HKDF-SHA-256), Argon2id con `hash-wasm` |
| Fogli di calcolo (nel browser) | `read-excel-file`, `write-excel-file`, lettore CSV interno |
| Database | MySQL 8.4 in Docker, schema versionato con Flyway |
| Frontend | Angular 22 (standalone, zoneless), TypeScript, Vitest |
| Test backend | Testcontainers (MySQL) |

## Struttura del repository

```
backend-springboot/pass/   API REST (Maven wrapper incluso)
  docker/                  MySQL in Docker per lo sviluppo locale
frontend-angular/          interfaccia web
```

Il backend è organizzato a livelli: `controller` → `service` → `repository`, con
`entity`, `dto`, `mapper` ed `exception` in package separati.

## Avvio in locale

Servono Docker, Java 21 e Node.js (versione LTS recente).

**1. Database**

```bash
cd backend-springboot/pass/docker
cp .env.example .env          # scegli utente e password
docker compose up -d          # attendi lo stato "healthy"
```

Database e utente applicativo vengono creati al primo avvio. Per collegarti con MySQL
Workbench vedi [`backend-springboot/pass/docker/README.md`](backend-springboot/pass/docker/README.md).

**2. Backend** (porta 8080)

```bash
cd backend-springboot/pass
cp .env.example .env          # DB_USERNAME e DB_PASSWORD = MYSQL_USER e MYSQL_PASSWORD,
                              # APP_ENCRYPTION_KEY = openssl rand -base64 32
./mvnw spring-boot:run
```

Lo schema delle tabelle viene creato da Flyway al primo avvio.

**3. Frontend** (porta 3000)

```bash
cd frontend-angular
npm install
npm start
```

Apri <http://localhost:3000>. Le chiamate a `/api/*` sono inoltrate al backend
dal proxy di sviluppo.

## Passare alla cifratura nel browser

Chi aveva già dati salvati con la versione precedente li converte una volta sola. **La
conversione non si può annullare**: prima fai una copia del database.

```bash
docker exec propass-mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysqldump -u"$MYSQL_USER" \
  --single-transaction --no-tablespaces "$MYSQL_DATABASE"' > ~/propass-dump.sql
```

Poi avvia il backend (Flyway aggiorna lo schema), accedi con la password di sempre e segui
la pagina che si apre: scegli la password principale, salva la chiave di recupero e
conferma. Il file del dump contiene i dati vecchi: conservalo con cura ed eliminalo quando
non serve più. Per leggerlo serve anche la `APP_ENCRYPTION_KEY` di `.env`.

## Importare ed esportare

Pagina **Importa ed esporta** (dal vault o dal menu dell'account). I file si leggono e si
creano nel browser: al server arrivano solo voci già cifrate.

**Importare.** File `.xlsx` o `.csv` (fino a 5 MB e 2000 righe) oppure un backup `.json` di
ProPass. La prima riga contiene i nomi delle colonne: `Nome`, `Link`, `Username`,
`Password` e `Note`; sono riconosciute le intestazioni dei CSV di Chrome, Safari, Firefox,
Bitwarden e LastPass, e le altre si abbinano a mano. Prima di salvare c'è un'anteprima: le
voci già presenti si saltano; per quelle con stesso nome, link e username ma password o
note diverse si sceglie se tenerle, sostituirle o aggiungerle. Le righe scartate si possono
scaricare in un report senza password.

**Esportare**, dopo aver ridigitato la password principale:

- **backup cifrato** (consigliato): si apre solo con la password scelta al momento;
- **Excel** o **CSV** (quest'ultimo dopo una doppia conferma): contengono le password **in
  chiaro**.

**Google Fogli.** Senza configurazione si passa dai file: si carica l'`.xlsx` su Drive,
oppure da Fogli si usa *File → Scarica*. Per il collegamento diretto (crea un foglio nel
proprio Drive, legge un foglio dal suo link) serve un ID client OAuth:

1. in [Google Cloud Console](https://console.cloud.google.com/) crea un progetto e abilita
   la **Google Sheets API**;
2. configura la schermata di consenso (tipo *Esterno*, in modalità di test) e aggiungi il
   tuo indirizzo tra gli utenti di test;
3. crea un **ID client OAuth** di tipo *Applicazione web*, con origine JavaScript
   autorizzata `http://localhost:3000`;
4. scrivi l'ID in `backend-springboot/pass/.env` come `GOOGLE_CLIENT_ID=...` e riavvia il
   backend.

Il token di Google resta nel browser e non viene salvato. I permessi richiesti sono
`drive.file` (solo i file creati da ProPass) per esportare e `spreadsheets.readonly` per
leggere un foglio; in modalità di test Google avvisa che l'app non è verificata.

## API

| Metodo | Percorso | Descrizione |
|---|---|---|
| `POST` | `/account` | registrazione (chiave di accesso e chiavi avvolte) |
| `POST` | `/auth/prelogin`, `/auth/login` | parametri di derivazione, accesso |
| `GET` | `/auth/chiave` | chiave del vault avvolta |
| `POST` | `/auth/blocca`, `/auth/sblocca` | blocco della sessione |
| `POST` | `/auth/recupero/inizia`, `/auth/recupero/completa` | recupero con la chiave |
| `GET` / `PUT` / `DELETE` | `/account/me` | leggi, modifica, elimina il proprio account |
| `PUT` | `/account/me/credenziali`, `/account/me/recupero` | nuova password principale, nuova chiave di recupero |
| `POST` | `/account/me/esportazione` | conferma e registra un'esportazione |
| `GET` / `PUT` | `/account/me/preferenze`, `/{tipo}` | preferenze cifrate |
| `GET` / `POST` / `DELETE` | `/account/me/sicurezza`, `/2fa/…`, `/sessioni`, `/attivita` | sicurezza dell'account |
| `PUT` / `GET` / `DELETE` | `/account/me/avatar/…` | colore e foto del profilo |
| `GET` / `POST` | `/password` | voci cifrate: elenco, nuova |
| `PUT` / `DELETE` | `/password/{id}` | modifica (con versione), sposta nel cestino |
| `POST` | `/password/importazione` | voci nuove e aggiornate in una transazione |
| `GET` / `POST` / `DELETE` | `/password/cestino…` | cestino, ripristino, cancellazione |
| `GET` | `/password/google` | ID client Google, se configurato |
| `GET` / `POST` | `/conversione` | passaggio alla cifratura nel browser |

Ogni operazione sul vault lavora solo sui dati dell'account in sessione.

## Sicurezza

- Dalla password principale, con **Argon2id** e **HKDF**, il browser ricava due chiavi: una
  cifra e non lascia mai il dispositivo, l'altra serve ad accedere e il server ne salva
  solo l'hash.
- Voci e preferenze sono cifrate con **AES-256-GCM** da una chiave del vault casuale,
  conservata avvolta con la password principale e con la chiave di recupero.
- Sessione lato server con cookie, protezione **CSRF**, limite ai tentativi, blocco
  applicato anche dal server.
- Nessun segreto nel repository: credenziali e chiavi in file `.env` ignorati da git.

## Limiti noti

- **Senza password principale e chiave di recupero i dati sono persi**, per costruzione.
- Chi controlla il server potrebbe distribuire un frontend alterato: la cifratura nel
  browser protegge i dati salvati, non da un server che serve codice ostile.
- Il segreto della verifica in due passaggi resta cifrato dal server (`APP_ENCRYPTION_KEY`).
- Le sessioni sono in memoria: dopo un riavvio del backend si rientra.
- Date di creazione, numero di voci e dimensione dei blocchi restano visibili al server.
- Il backend usa una versione milestone di Spring Boot e il frontend una dipendenza
  (`lucide-angular`) tenuta con un `overrides` in `package.json`.
