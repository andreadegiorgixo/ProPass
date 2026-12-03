# Porting delle funzioni di Cassaforte dentro ProPass

Deciso il 2026-12-03: tutte le funzioni di `app/` (solo modello) vanno riscritte in Angular + Spring Boot + MySQL.

## Fasi

- [x] 0. Punto di partenza: backend `./mvnw test` verde, frontend 128/128. Copia dei sorgenti in `~/propass-backup-2026-12-03-prima-del-porting/`.
- [x] 1. Barra di navigazione, generatore (password, passphrase, PIN), generatore nel pannello, password a caratteri grandi, appunti svuotati dopo 30 s.
- [x] 2. Campi nuovi (preferita, cartella, etichette, 2FA, data cambio password), cronologia, conflitti 409, cestino 30 giorni. Migrazione V3.
- [x] 3. Analisi di sicurezza (deboli, riusate, vecchie, senza 2FA), controllo violazioni HIBP, panoramica, revisione guidata.
- [x] 4. Regole di generazione e domini, impostazioni (aspetto, appunti). Il tempo di blocco automatico arriva con la fase 6.
- [x] 5. Sicurezza account: cambio password con quella attuale, 2FA TOTP + codici di riserva, sessioni con revoca, registro attività, limite ai tentativi. Migrazione V6. Dopo un riavvio del backend si rientra (le sessioni sono in memoria).
- [x] 6. Ricerca rapida dei comandi (⌘/Ctrl+K), scorciatoie (/, n, g, l), blocco manuale e automatico applicato anche dal server (423). Copia dei sorgenti a questo punto in `~/propass-backup-2026-12-03-dopo-fase-6/`.
- [x] 7. Cifratura nel browser (zero-knowledge): Argon2id, chiave del vault, chiave di recupero, ricerca e import/export nel browser, conversione delle password esistenti. Backend 47/47, frontend 191/191, build, prova completa nel browser contro un backend con database usa e getta.

## Regole

- Pacchetti a strati ed entity `Account` / `Password`; nomi in italiano come il resto del codice.
- Grafica: bianco, viola scuro, accento limone, Bricolage Grotesque; niente gradienti né font classici.
- Mai modificare una migrazione già applicata: V3 in poi.
- Il backend vero non si avvia con migrazioni nuove senza un dump del database fatto subito prima.
- Test del backend in una copia nello scratchpad (la cartella vera può avere il server acceso).
- Nessun commit senza richiesta.

## Fase 7: disegno

Chiavi: Argon2id (m=64 MiB, t=3, p=1, mai sotto 19 MiB / t=2) sulla password principale → HKDF → chiave di cifratura (resta nel browser) e chiave di accesso (va al server al posto della password, che ne salva l'hash). Chiave del vault casuale, avvolta con la password e con la chiave di recupero. AAD: `voce:<uid>:v1`, `preferenza:<tipo>:v1`, `chiave-vault:master:v1`, `chiave-vault:recupero:v1`.

Server (V7): `account` + sale, kdf, chiave_vault, recupero; `password` + uid, dati (i campi in chiaro diventano NULL dopo la conversione). Endpoint: `/auth/prelogin`, `/auth/chiave`, `/auth/recupero/{inizia,completa}`, `/account/me/{credenziali,recupero,esportazione}`, `/conversione` (GET dati vecchi, POST convertiti in una transazione), `/password` solo con voci cifrate + `/password/importazione`. Spariscono: ricerche lato server, import/export Excel lato server (POI), esiti violazioni per riga (ora preferenza cifrata `violazioni`).

Browser: `core/crypto/`, VaultService che decifra e cerca in locale, registrazione con chiave di recupero, pagine `/recupero` e `/conversione`, import/export nel browser (read-excel-file / write-excel-file: niente più .xls), export cifrato, password principale nuova di almeno 14 caratteri e controllata su HIBP.

La conversione dei dati veri la fa l'utente dalla pagina `/conversione`, **dopo un dump del database**.

Dopo il porting, tolto su richiesta (2026-12-03) il collegamento a Google Fogli: si usano Excel e CSV, più il backup cifrato.

## Resta da fare (all'utente)

- Sul database vero: migrato a V7 il 2026-12-03 (dump preso prima in `~/propass-backup-2026-12-03-prima-della-migrazione/`). Restano accesso e pagina `/conversione`.
- Unire il ramo `feature/vault-cifrato` in `main`. `app/` resta fuori dal repository.

## Dopo il porting

Il 2026-12-03 il progetto è stato preparato per la pubblicazione (ramo `feature/produzione`): da MySQL a PostgreSQL con uno schema nuovo (`V1`), API sotto `/api`. Le indicazioni sopra su MySQL e sulle migrazioni V3–V7 valgono per la versione fino al commit `8cb5c77`. Vedi [docs/PUBBLICAZIONE.md](docs/PUBBLICAZIONE.md).
