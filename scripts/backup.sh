#!/usr/bin/env bash
# =============================================================
# backup.sh — dump database PostgreSQL ke berkas .sql.gz
# Simpan di folder backups/, hapus otomatis yang lebih tua dari 14 hari.
# Saran cron (tiap hari 02:00): 0 2 * * * /path/ke/project/scripts/backup.sh
# =============================================================
set -euo pipefail
cd "$(dirname "$0")/.."

set -a
. ./.env
set +a

mkdir -p backups
STAMP=$(date +%Y%m%d_%H%M%S)
OUT="backups/${POSTGRES_DB}_${STAMP}.sql.gz"

docker compose exec -T db pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner \
  | gzip > "$OUT"

echo "Backup selesai: $OUT ($(du -h "$OUT" | cut -f1))"

# Rotasi: hapus backup lebih tua dari 14 hari
find backups -name '*.sql.gz' -type f -mtime +14 -print -delete
