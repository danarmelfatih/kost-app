# =============================================================
# FILE   : backend/Dockerfile
# FUNGSI : Resep membangun image backend (Bun + Express)
# DIPANGGIL OLEH : docker-compose.yml (service api -> build: ./backend)
# =============================================================

# Image resmi Bun versi Alpine (kecil dan ringan)
FROM oven/bun:1-alpine

# Semua perintah berikutnya dijalankan dari folder /app di dalam container
WORKDIR /app

# Salin file dependency dulu, supaya hasil `bun install` bisa di-cache
# dan tidak diulang selama package.json tidak berubah
COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile --production

# Baru salin kode sumber
COPY src ./src

# Siapkan folder upload dan serahkan ke user non-root "bun"
# (keamanan: aplikasi tidak berjalan sebagai root)
RUN mkdir -p uploads && chown -R bun:bun /app/uploads
USER bun

# Port internal aplikasi (dipetakan ke host oleh docker-compose.yml)
EXPOSE 3000

# Perintah saat container menyala -> src/server.js
CMD ["bun", "src/server.js"]