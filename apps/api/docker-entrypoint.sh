#!/bin/sh
set -e

npx prisma migrate deploy --schema apps/api/prisma/schema.prisma

if [ "$RUN_DEMO_SEED" = "true" ]; then
  npm run prisma:demo-seed -w @cleanops/api
fi

exec "$@"
