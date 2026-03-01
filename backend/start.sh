#!/bin/sh

set -e

echo "=== Veritabani Migrasyonlari Baslatiliyor ==="
node srcs/db/migrate.js
echo "=== Migrasyonlar Tamamlandi ==="

echo "=== Fastify Sunucusu Baslatiliyor ==="
npm run start