#!/bin/sh
# Writes snapshots/placesgh-data.sql.gz from the local database, for a GitHub release.
# Only open data: place suggestions and reports, which people send in, stay out.
set -eu
cd "$(dirname "$0")/.."
mkdir -p snapshots

docker compose exec -T postgres pg_dump -U placesgh -d placesgh \
  --data-only --disable-triggers --no-owner --no-privileges \
  -t public.admin_areas -t public.localities -t public.places \
  -t public.place_sources -t public.ingest_runs \
  | gzip -9 > snapshots/placesgh-data.sql.gz

ls -lh snapshots/placesgh-data.sql.gz
