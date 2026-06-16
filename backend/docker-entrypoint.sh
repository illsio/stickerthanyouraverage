#!/bin/sh
set -e

echo "[entrypoint] applying database migrations..."
npx prisma migrate deploy

echo "[entrypoint] seeding database (idempotent)..."
node prisma/seed.js || echo "[entrypoint] seed step reported an issue (continuing)"

echo "[entrypoint] starting API..."
exec node src/index.js
