#!/usr/bin/env bash
# Copia cifrata del database di produzione sul tuo computer, in più dei backup del fornitore.
# Serve Docker (per mysqldump) e openssl. Chiede le password: non vanno nella riga di comando.
#
#   DB_HOST=... DB_USER=propass_app ./scripts/backup-database.sh [cartella]
set -euo pipefail

: "${DB_HOST:?imposta DB_HOST (host del database)}"
: "${DB_USER:?imposta DB_USER (per esempio propass_app)}"
DB_PORT="${DB_PORT:-3306}"
DB_NAME="${DB_NAME:-propass}"
DB_SSL_MODE="${DB_SSL_MODE:-REQUIRED}"
cartella="${1:-$HOME/propass-backup}"

if [ -z "${MYSQL_PWD:-}" ]; then
  read -rsp "Password del database: " MYSQL_PWD
  echo
fi
read -rsp "Password con cui cifrare la copia (conservala): " BACKUP_PASSWORD
echo
read -rsp "Ripetila: " ripetuta
echo
[ -n "$BACKUP_PASSWORD" ] && [ "$BACKUP_PASSWORD" = "$ripetuta" ] || { echo "Le password non coincidono." >&2; exit 1; }

umask 077
mkdir -p "$cartella"
file="$cartella/propass-$(date +%Y-%m-%d-%H%M%S).sql.enc"
export MYSQL_PWD BACKUP_PASSWORD

# In caso di errore non deve restare un file a metà che sembra una copia buona.
trap 'rm -f "$file"' ERR
docker run --rm -e MYSQL_PWD mysql:8.4 mysqldump \
  --host="$DB_HOST" --port="$DB_PORT" --user="$DB_USER" --ssl-mode="$DB_SSL_MODE" \
  --single-transaction --no-tablespaces --set-gtid-purged=OFF "$DB_NAME" \
  | openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -pass env:BACKUP_PASSWORD -out "$file"

echo "Copia creata: $file"
echo "Per leggerla: openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in FILE -out propass.sql"
