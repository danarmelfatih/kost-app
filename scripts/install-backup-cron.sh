#!/usr/bin/env bash
# =============================================================
# install-backup-cron.sh — pasang cron backup harian (idempoten)
# Default: tiap hari pukul 02:00 waktu server.
# Pemakaian:
#   ./scripts/install-backup-cron.sh
# Ubah jadwal:
#   BACKUP_CRON="30 1 * * *" ./scripts/install-backup-cron.sh
# Hapus:
#   crontab -l | grep -v 'scripts/backup.sh' | crontab -
# =============================================================
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SCHEDULE="${BACKUP_CRON:-0 2 * * *}"
CRON_LINE="$SCHEDULE cd $ROOT && ./scripts/backup.sh >> $ROOT/backups/backup.log 2>&1"

TMP="$(mktemp)"
crontab -l 2>/dev/null | grep -v 'scripts/backup.sh' > "$TMP" || true
echo "$CRON_LINE" >> "$TMP"
crontab "$TMP"
rm -f "$TMP"

echo "Cron backup terpasang:"
echo "  $CRON_LINE"
