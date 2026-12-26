# Self-hosting

PlacesGH is open source (code MIT, data ODbL). You can run the whole thing — database, API and the data pipeline — yourself.

## Run it with Docker

The quickest way. You need [Docker](https://www.docker.com/products/docker-desktop/).

```bash
git clone https://github.com/albertdugba/placesgh.git
cd placesgh
docker compose up
```

This starts Postgres (with PostGIS), Redis, a one-off data loader, and the API on `http://localhost:3000`. Open `http://localhost:3000/docs`. The loader fills an empty database from the published snapshot (or, if there's none, imports from the open sources — about 10 minutes).

## Work on the code

You need Node.js 22+ and pnpm (`corepack enable`).

```bash
pnpm install
cp .env.example .env
pnpm services:up      # just Postgres + Redis
pnpm db:migrate       # apply schema migrations
pnpm db:seed          # regions and districts
pnpm ingest all       # import every open source (~10 min)
pnpm dev              # API on :3000, website on :4321
```

## The ingest

`pnpm ingest all` runs the pipeline end to end. You can also run a single task:

```bash
pnpm ingest osm-finance     # just banks/ATMs/forex/mobile money from OSM
pnpm ingest localities      # towns and neighbourhoods
pnpm ingest all             # everything, in order
```

Re-running is safe — it updates places in place and never duplicates them. OSM is fetched through the public Overpass API; set `OVERPASS_URLS` to use your own mirror.

## Configuration

Settings come from `.env` (see `.env.example`). The main ones:

- `DATABASE_URL`, `REDIS_URL` — Postgres (PostGIS) and Redis.
- `DATABASE_POOL_MAX`, `MAX_CONCURRENT_REQUESTS` — connections per API process, and requests handled at once before it answers 503. See [SCALING.md](../SCALING.md).
- `PUBLIC_API_URL` — the URL the docs and examples show.
- `OVERPASS_URLS`, `OVERPASS_MAX_AGE_HOURS` — Overpass mirrors and the staleness guard.
- For the website's satellite map, add a free [Mapbox token](https://account.mapbox.com/access-tokens/) to `apps/web/.env` as `PUBLIC_MAPBOX_TOKEN`.

## Checks

```bash
pnpm lint && pnpm typecheck && pnpm test
```

For how the pieces fit together, see **[ARCHITECTURE.md](../ARCHITECTURE.md)**.
