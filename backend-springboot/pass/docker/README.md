# ProPass – database locale

PostgreSQL 17 in Docker, per lo sviluppo. In produzione il database è su Supabase
(vedi [docs/PUBBLICAZIONE.md](../../../docs/PUBBLICAZIONE.md)).

| File | Scopo |
|---|---|
| `docker-compose.yml` | Definizione dei container |
| `.env` | Password e porta **reali**. Locale, ignorato da git |
| `.env.example` | Modello da copiare in `.env` |

## Primo avvio

```bash
cp .env.example .env        # poi scrivi POSTGRES_PASSWORD
docker compose up -d        # avvia il database
docker compose --profile posta up -d   # in più: posta finta su http://localhost:8025
```

Nel file `pass/.env` metti gli stessi utente e password:

```properties
DATABASE_URL=jdbc:postgresql://localhost:5433/propass
DATABASE_USERNAME=propass
DATABASE_PASSWORD=<POSTGRES_PASSWORD>
```

## Comandi

```bash
docker compose ps           # stato: deve diventare "healthy"
docker compose logs -f      # log
docker compose stop         # ferma, i dati restano
docker compose down         # rimuove i container, i dati restano nel volume
docker compose down -v      # ATTENZIONE: cancella anche tutti i dati
```

Lo schema (`propass`) e le tabelle li crea Flyway all'avvio dell'applicazione.
Il database è raggiungibile solo da questo computer (`127.0.0.1:5433`).

## Il vecchio database MySQL

Le versioni fino al commit `8cb5c77` usavano MySQL (progetto Docker `propass`, volume
`propass-mysql-data`). Questo file non lo tocca. Per portare le tue password nella versione nuova
vedi "Spostare i tuoi dati" in `docs/PUBBLICAZIONE.md`.
