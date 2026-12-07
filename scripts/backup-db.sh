#!/usr/bin/env bash
# Daily database backup for Hostinger cron (D-066). Writes a compressed dump outside the web root and
# keeps the last 14 days. Usage (cron, once a day):
#   bash /home/<user>/domains/<site>/public_html/scripts/backup-db.sh /home/<user>/backups
# Reads DATABASE_URL from the environment or from the .env file next to this script's project.
set -euo pipefail
DEST="${1:-$HOME/backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
if [ -z "${DATABASE_URL:-}" ] && [ -f "$ROOT/.env" ]; then
  DATABASE_URL="$(grep -E '^DATABASE_URL=' "$ROOT/.env" | head -1 | cut -d= -f2- | tr -d '"')"
fi
[ -n "${DATABASE_URL:-}" ] || { echo "DATABASE_URL is not set" >&2; exit 1; }
# mysql://user:password@host:port/database
proto_removed="${DATABASE_URL#*://}"
creds="${proto_removed%%@*}"
hostpart="${proto_removed#*@}"
DB_USER="$(python3 -c 'import sys,urllib.parse;print(urllib.parse.unquote(sys.argv[1]))' "${creds%%:*}" 2>/dev/null || echo "${creds%%:*}")"
DB_PASS="$(python3 -c 'import sys,urllib.parse;print(urllib.parse.unquote(sys.argv[1]))' "${creds#*:}" 2>/dev/null || echo "${creds#*:}")"
DB_HOSTPORT="${hostpart%%/*}"
DB_NAME="${hostpart#*/}"; DB_NAME="${DB_NAME%%\?*}"
DB_HOST="${DB_HOSTPORT%%:*}"
DB_PORT="3306"; [ "$DB_HOSTPORT" != "$DB_HOST" ] && DB_PORT="${DB_HOSTPORT#*:}"
mkdir -p "$DEST"; chmod 700 "$DEST"
FILE="$DEST/nilevia-$(date +%Y%m%d-%H%M).sql.gz"
MYSQL_PWD="$DB_PASS" mysqldump -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" --single-transaction --routines --triggers --no-tablespaces "$DB_NAME" | gzip -9 > "$FILE"
chmod 600 "$FILE"
find "$DEST" -name 'nilevia-*.sql.gz' -mtime +"$KEEP_DAYS" -delete
echo "Backup written: $FILE ($(du -h "$FILE" | cut -f1))"
