#!/usr/bin/env bash
# =============================================================
# deploy.sh — build ulang & jalankan seluruh stack, lalu cek health.
# Migrasi otomatis dijalankan oleh service `migrate` sebelum `api`.
# =============================================================
set -euo pipefail
cd "$(dirname "$0")/.."

echo "== Build & jalankan stack =="
docker compose up -d --build

echo "== Status container =="
docker compose ps

echo "== Cek health API (lewat Nginx) =="
for i in $(seq 1 20); do
  if docker compose exec -T web wget -qO- http://api:3000/api/health 2>/dev/null; then
    echo
    echo "Deploy selesai."
    exit 0
  fi
  sleep 2
done

echo "Health belum merespons. Periksa: docker compose logs api"
exit 1
