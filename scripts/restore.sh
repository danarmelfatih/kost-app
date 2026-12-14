#!/usr/bin/env bash
# =============================================================
# restore.sh — memulihkan database dari berkas backup .sql.gz
# Pemakaian: scripts/restore.sh backups/kost_app_20260101_020000.sql.gz
# PERINGATAN: menimpa data yang ada di database saat ini.
# =============================================================
set -euo pipefail
cd "$(dirname "$0")/.."

set -a
. ./.env
set +a

FILE="${1:-}"
if [ -z "$FILE" ] || [ ! -f "$FILE" ]; then
  echo "Pemakaian: scripts/restore.sh backups/<file>.sql.gz"
  exit 1
fi

echo "PERINGATAN: data pada database ${POSTGRES_DB} akan ditimpa dari:"
echo "  $FILE"
echo "Tekan Enter untuk melanjutkan, atau Ctrl+C untuk membatalkan."
read -r

gunzip -c "$FILE" | docker compose exec -T db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"
echo "Restore selesai."
