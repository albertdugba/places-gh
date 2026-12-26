# Load tests

For a local or staging API only. The scripts refuse `placesgh.dev`, and any
other remote host unless `LOAD_ALLOW_HOST` names it.

## Set up a throwaway stack

From the repository root, with ports that don't clash with `docker-compose.yml`:

```bash
docker run -d --name placesgh-load-pg --cpus 2 --memory 1g --shm-size 256m -p 127.0.0.1:55432:5432 -e POSTGRES_USER=placesgh -e POSTGRES_PASSWORD=placesgh -e POSTGRES_DB=placesgh imresamu/postgis:16-3.5
docker run -d --name placesgh-load-redis -p 127.0.0.1:56379:6379 redis:7-alpine
export DATABASE_URL=postgres://placesgh:placesgh@localhost:55432/placesgh
pnpm --filter @placesgh/db exec tsx src/migrate.ts
gunzip -c snapshots/placesgh-data.sql.gz | docker exec -i placesgh-load-pg psql -q -U placesgh placesgh
docker exec placesgh-load-pg psql -U placesgh placesgh -c "vacuum analyze"
pnpm --filter @placesgh/api... build
```

Start the API from `apps/api`. `TRUST_PROXY=loopback` lets the generator act as
many clients through `X-Forwarded-For`, so the real rate limiter stays on:

```bash
NODE_ENV=production PORT=3900 REDIS_URL=redis://localhost:56379 TRUST_PROXY=loopback node dist/index.js
```

## Run

From `apps/api`:

```bash
npx tsx load/run.ts                                        # ramp, sustained, spike, recovery
npx tsx load/run.ts --stages steady:200x25 --clients 60000 # your own stages: name:RPSxSECONDS
npx tsx load/run.ts --only nearby,where --reuse 0.9        # some endpoints, 90% repeated URLs
npx tsx load/explain.ts                                    # EXPLAIN ANALYZE of the real queries
npx tsx load/compare.ts                                    # two builds must give the same answers
```

- `LOAD_DATABASE_URL` also reports connections and active queries.
- `LOAD_API_KEYS` (comma-separated) sends authenticated requests.
- `--out file.json` keeps the full report.

Requests start on a fixed schedule whether or not earlier ones have finished,
and latency counts from the scheduled time, so queueing is not hidden. Latency
covers 200 answers only; read it together with the 503 and timeout counts.
Use enough `--clients` to stay under 60 requests a minute each. A run is capped
at 180 s and 1,000 requests a second.
