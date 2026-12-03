#!/usr/bin/env bash
# Copia cifrata del database di produzione sul tuo computer, in più dei backup di Supabase.
# Serve Docker (per pg_dump) e openssl. Chiede le password: non vanno nella riga di comando.
#
#   PGHOST=... PGUSER=propass_app.<rif> ./scripts/backup-database.sh [cartella]
set -euo pipefail

: "${PGHOST:?imposta PGHOST (host del session pooler)}"
: "${PGUSER:?imposta PGUSER (propass_app.<riferimento del progetto>)}"
PGPORT="${PGPORT:-5432}"
PGDATABASE="${PGDATABASE:-postgres}"
PGSSLMODE="${PGSSLMODE:-require}"
cartella="${1:-$HOME/propass-backup}"

if [ -z "${PGPASSWORD:-}" ]; then
  read -rsp "Password del database: " PGPASSWORD
  echo
fi
read -rsp "Password con cui cifrare la copia (conservala): " BACKUP_PASSWORD
echo
read -rsp "Ripetila: " ripetuta
echo
[ -n "$BACKUP_PASSWORD" ] && [ "$BACKUP_PASSWORD" = "$ripetuta" ] || { echo "Le password non coincidono." >&2; exit 1; }

umask 077
mkdir -p "$cartella"
file="$cartella/propass-$(date +%Y-%m-%d-%H%M%S).dump.enc"
export PGHOST PGPORT PGUSER PGDATABASE PGSSLMODE PGPASSWORD BACKUP_PASSWORD

# In caso di errore non deve restare un file a metà che sembra una copia buona.
trap 'rm -f "$file"' ERR
docker run --rm -e PGHOST -e PGPORT -e PGUSER -e PGDATABASE -e PGSSLMODE -e PGPASSWORD \
  postgres:17-alpine pg_dump --format=custom --schema=propass --no-owner \
  | openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -pass env:BACKUP_PASSWORD -out "$file"

echo "Copia creata: $file"
echo "Per leggerla: openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in FILE -out propass.dump"
