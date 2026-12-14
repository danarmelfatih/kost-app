#!/usr/bin/env sh
# =============================================================
# FILE   : scripts/seed-demo.sh
# FUNGSI : Menjalankan scripts/seed-demo.sql ke database di container db.
# CARA   : sh scripts/seed-demo.sh
# CATATAN: Membaca POSTGRES_USER/POSTGRES_DB dari env container (bukan .env
#          di host), jadi password tidak pernah dicetak.
# =============================================================
set -eu

cd "$(dirname "$0")/.."

docker compose exec -T db sh -c \
  'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < scripts/seed-demo.sql

echo "Seed demo selesai."
