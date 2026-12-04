# YouPass – MySQL in Docker

Database MySQL 8.4 (LTS) per lo sviluppo locale di YouPass.

| File | Scopo |
|---|---|
| `docker-compose.yml` | Definizione del container (modifica qui se serve) |
| `.env` | Password e porta **reali**. Locale, ignorato da git |
| `.env.example` | Modello da copiare in `.env` su un'altra macchina |

## Comandi (da questa cartella)

```bash
docker compose up -d        # avvia (il primo avvio crea database e utente)
docker compose ps           # stato: deve diventare "healthy"
docker compose logs -f      # log di MySQL
docker compose stop         # ferma, i dati restano
docker compose down         # rimuove il container, i dati restano nel volume
docker compose down -v      # ATTENZIONE: cancella anche tutti i dati
```

## Porta

Il database è raggiungibile sulla porta **3307** del tuo computer (cambiala con
`MYSQL_HOST_PORT` nel file `.env`). La porta è esposta solo su `127.0.0.1`: non è
raggiungibile dalla rete.

## Connessione da MySQL Workbench

Nuova connessione (+), poi:

| Campo | Valore |
|---|---|
| Connection Name | `YouPass` |
| Connection Method | Standard (TCP/IP) |
| Hostname | `127.0.0.1` |
| Port | `3307` |
| Username | il valore di `MYSQL_USER` nel file `.env` |
| Password | il valore di `MYSQL_PASSWORD` nel file `.env` |
| Default Schema | `propass` |

Per amministrare il server usa `root` con `MYSQL_ROOT_PASSWORD`.

## Per Spring Boot (`pass/.env`)

```properties
DB_URL=jdbc:mysql://localhost:3307/propass
DB_USERNAME=<MYSQL_USER>
DB_PASSWORD=<MYSQL_PASSWORD>
```

## Note

- Lo schema delle tabelle lo crea Flyway dall'applicazione, non questo container.
- Le password cambiate in `.env` dopo il primo avvio **non** hanno effetto sui dati
  già creati: vanno cambiate anche in MySQL (`ALTER USER`).

## Posta finta (facoltativa)

`docker compose --profile posta up -d` avvia Mailpit: le email si leggono su http://localhost:8025.
