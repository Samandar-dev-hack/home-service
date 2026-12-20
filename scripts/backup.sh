#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p backups
stamp=$(date +%Y-%m-%d_%H%M)
docker compose --env-file .env.production exec -T db pg_dump -U home_service -d home_service --no-owner --clean --if-exists \
  | gzip > "backups/db_$stamp.sql.gz"
docker run --rm -v home-service_uploads:/data:ro -v "$PWD/backups:/out" alpine:3.22 \
  tar czf "/out/uploads_$stamp.tgz" -C /data .
find backups -type f -mtime +14 -delete
echo "Zaxira tayyor: backups/db_$stamp.sql.gz, backups/uploads_$stamp.tgz"
