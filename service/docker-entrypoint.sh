#!/bin/sh
set -e

echo "Silbato API · aplicando migraciones Prisma"
attempt=1
until npx prisma migrate deploy; do
  if [ "$attempt" -ge 20 ]; then
    echo "No fue posible conectar con MySQL después de $attempt intentos" >&2
    exit 1
  fi
  echo "MySQL aún no está listo (intento $attempt). Reintentando en 3s…"
  attempt=$((attempt + 1))
  sleep 3
done

if [ "${RUN_SEED:-false}" = "true" ]; then
  echo "Ejecutando seed de demostración"
  npx ts-node prisma/seed.ts || echo "Seed omitido"
fi

echo "Silbato API · iniciando en el puerto ${PORT:-3000}"
exec node dist/main.js
