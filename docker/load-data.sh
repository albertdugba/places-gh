#!/bin/sh
# Fills an empty database: restores the published snapshot if there is one,
# otherwise imports every open source from scratch (about 10 minutes).
# A database that already has places is left alone.
set -eu

DEFAULT_SNAPSHOT=https://github.com/albertdugba/places-gh/releases/latest/download/placesgh-data.sql.gz
SNAPSHOT_URL="${PLACESGH_SNAPSHOT_URL-$DEFAULT_SNAPSHOT}"
SNAPSHOT_FILE=/tmp/placesgh-data.sql.gz

echo "Applying migrations"
pnpm --silent --filter @placesgh/db exec tsx src/migrate.ts

places=$(psql "$DATABASE_URL" -tAc 'select count(*) from places')
if [ "$places" -gt 0 ]; then
  echo "The database already has $places places; nothing to load."
  exit 0
fi

restore_snapshot() {
  [ -n "$SNAPSHOT_URL" ] || return 1
  echo "Downloading the data snapshot from $SNAPSHOT_URL"
  curl -fsSL --retry 3 -o "$SNAPSHOT_FILE" "$SNAPSHOT_URL" || return 1
  echo "Restoring the snapshot"
  # One transaction: a snapshot that doesn't fit this schema leaves nothing behind.
  gunzip -c "$SNAPSHOT_FILE" | psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 --single-transaction >/dev/null
}

if restore_snapshot; then
  echo "Loaded $(psql "$DATABASE_URL" -tAc 'select count(*) from places') places from the snapshot."
  exit 0
fi

echo "No usable snapshot, so importing from the open sources (about 10 minutes)"
pnpm --silent --filter @placesgh/db exec tsx src/seed/regions.ts
pnpm --silent --filter @placesgh/ingest exec tsx src/run.ts all
