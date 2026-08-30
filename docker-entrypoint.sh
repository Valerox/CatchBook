#!/bin/sh
# Applies pending migrations and refreshes the fish catalogue, then hands over to
# the application. Both steps are idempotent, so a restart is always safe:
# `migrate deploy` only applies migrations that have not run, and the seed upserts
# by natural key, which leaves every existing catch untouched.
set -e

DATA_DIR="${DATA_DIR:-/app/data}"
mkdir -p "$DATA_DIR/uploads"

echo "==> Applying database migrations"
npx prisma migrate deploy

if [ "${SEED_ON_START:-true}" = "true" ]; then
  echo "==> Seeding regions and fish species"
  npx tsx prisma/seed.ts
fi

echo "==> Starting Catchbook on port ${PORT:-3000}"
exec "$@"
