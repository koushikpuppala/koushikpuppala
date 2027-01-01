#!/bin/sh
set -e

echo "Running Prisma migrations..."
# The Prisma CLI is called directly because pnpm would need Corepack, which Node 25+ images do not
# ship. The db ref stays where it is, because the image must never rewrite a tracked file.
cd /app/packages/prisma
./node_modules/.bin/prisma db migrate --no-advance-ref

echo "Starting server..."
cd /app/apps/server
exec node dist/main.js
