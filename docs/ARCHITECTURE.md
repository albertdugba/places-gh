# PlacesGH architecture

PlacesGH is one open dataset of places in Ghana (schools, banks, ATMs, health
facilities, churches, mosques, markets, stations…) served through a public API,
bulk downloads and a map.

## Monorepo layout

```
placesgh/
├── apps/
│   ├── api/              Hono HTTP API (public)
│   ├── explorer/         Map explorer: Next.js + MapLibre (later)
│   └── docs/             Docs site (later)
├── packages/
│   ├── db/               Drizzle schema, migrations, DB client  (internal)
│   ├── categories/       Category taxonomy as YAML              (published as JSON)
│   ├── ingest/           Data import pipeline, one file per source (internal)
│   └── sdk/              @placesgh/sdk, the TypeScript client   (published)
├── docs/                 Architecture, data policy, contributing
└── docker-compose.yml    PostGIS + Redis for local development
```

Tooling: **pnpm workspaces + Turborepo**, TypeScript everywhere, **Biome** for
lint/format, **Changesets** for publishing packages (later).

## Request flow

```
client ─▶ Cloudflare (edge cache, DDoS, IP limits)
       ─▶ API containers (Hono, stateless, N replicas)
            ├─ middleware: request-id → logger → cache headers → (api key → rate limit)
            ├─ route      (OpenAPI schema + validation, apps/api/src/modules/*/routes.ts)
            ├─ service    (business rules, apps/api/src/modules/*/service.ts)
            └─ repository (SQL via Drizzle, apps/api/src/modules/*/repository.ts)
       ─▶ PgBouncer ─▶ Postgres + PostGIS (primary for writes, replicas for reads)
```

### Layers in the API

Each feature lives in `apps/api/src/modules/<feature>/`:

| File            | Responsibility                                                        | Rule                                   |
| --------------- | --------------------------------------------------------------------- | -------------------------------------- |
| `schemas.ts`    | Zod schemas for params and responses (these produce the OpenAPI spec) | The public contract. Change carefully. |
| `routes.ts`     | HTTP: parse input, call the service, shape the response               | No SQL here                            |
| `service.ts`    | Business rules: defaults, limits, confidence filters                  | No HTTP and no SQL here                |
| `repository.ts` | Database queries (Drizzle + raw PostGIS SQL)                          | Only place that touches the DB         |
| `mappers.ts`    | DB row → public JSON (snake_case, stable field names)                 | Keeps DB columns private               |

This keeps each layer small and testable, and makes it obvious to a new
contributor where a change belongs.

### API design rules

- **Versioned paths**: everything lives under `/v1`. Breaking changes mean `/v2`.
- **OpenAPI first**: routes are declared with `@hono/zod-openapi`. The spec is
  served at `/openapi.json`, interactive docs at `/docs`, and the SDKs are
  generated from it.
- **Stable IDs**: `gh_pl_xxxxxxxxxxxx`. IDs never change, even if a place's
  source data changes.
- **Cursor pagination**: `?limit=` (max 100) + `next_cursor`. No offset paging.
- **Trust in every response**: `confidence`, `verification`, `last_verified_at`,
  and `sources` (on the detail endpoint).
- **Errors**: `{ "error": { "code": "not_found", "message": "…" } }` with correct
  HTTP status codes.
- **Caching**: public GETs send `Cache-Control: public, s-maxage=…,
  stale-while-revalidate=…` so Cloudflare serves most traffic.

### Endpoints (v1)

| Method | Path                                                                                                                                                                                          | Purpose                                                                                                |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| GET    | `/v1/schools`, `/v1/churches`, `/v1/mosques`, `/v1/banks`, `/v1/atms`, `/v1/forex-bureaus`, `/v1/hospitals`, `/v1/clinics`, `/v1/pharmacies`, `/v1/emergency`, `/v1/government`, `/v1/courts` | Friendly lists with their own filters (`level`, `denomination`, `bank`, `type`, `ownership`, `agency`) |
| GET    | `/v1/places`                                                                                                                                                                                  | Every category; `category`, `q`, `near` + `radius`, area filters, `updated_since`; cursor              |
| GET    | `/v1/places/{id}`                                                                                                                                                                             | One place with its sources                                                                             |
| GET    | `/v1/categories`                                                                                                                                                                              | Category tree                                                                                          |
| GET    | `/v1/regions`                                                                                                                                                                                 | The 16 regions with district counts                                                                    |
| GET    | `/v1/regions/{id}/districts`                                                                                                                                                                  | Districts in a region, optional `type` (metropolitan, municipal, district)                             |
| GET    | `/v1/districts`, `/v1/districts/{id}`                                                                                                                                                         | All 261 MMDAs; `include=boundary` adds GeoJSON                                                         |
| GET    | `/v1/localities`, `/v1/localities/{id}`                                                                                                                                                       | Cities, towns, villages, neighbourhoods; `q=` search                                                   |
| GET    | `/v1/where`                                                                                                                                                                                   | Reverse geocoding: region, district, town, neighbourhood for a point                                   |
| GET    | `/health`                                                                                                                                                                                     | Liveness and DB check                                                                                  |

Every list endpoint accepts the same core parameters: `q` (fuzzy name search),
`near=lat,lng` + `radius` (closest first, adds `distance_m`), the area filters,
`limit` and `cursor`. Collections are defined in `apps/api/src/modules/collections/`
with `defineCollection()`, so adding `/v1/hospitals` is a few lines.

Regions and districts accept an id or a slug (`GH-AA` or `greater-accra`).

Planned: `/v1/places/{id}/reports` (user corrections), `/v1/changes` (change
feed), `/v1/stats/coverage`, `/v1/exports`.

## Data model

```
admin_areas     region (16) → district / MMDA (261, with assembly type) → sub-district
                boundary polygons; retired with valid_to, never deleted
localities      city / town / village / hamlet, and suburb / neighbourhood (parent = town)
places          one row per real-world place; location is geography(Point, 4326);
                region, district, locality and neighbourhood computed from location
place_sources   where each place came from: (source, source_id) is unique
place_reports   corrections from users and apps, waiting for review
ingest_runs     one row per import run, with added/updated/unchanged counts
```

Indexes: GiST on `places.location` (nearby), GIN trigram on `places.name`
(search), B-tree on `(category, region_id)` and `updated_at`.

### Location hierarchy

Every place's area is computed from its coordinates
(`packages/ingest/src/areas/assign.ts`):

1. **District**: the district polygon containing the point. Region = the
   district's parent.
2. **Locality**: the nearest settlement within its radius: city 15 km, town
   5 km, village 2 km, hamlet 1 km.
3. **Neighbourhood**: the nearest suburb or neighbourhood within 1.5 km.

The radius rules live in `packages/db/src/areas.ts` and are shared with
`/v1/where`, so the importer and the API always agree. Sub-district councils
and electoral constituencies are planned; open data for them is still sparse.

## Ingestion pipeline

Every source is a file in `packages/ingest/src/sources/` created with
`defineSource()`. Each run goes through the same steps:

```
fetch ─▶ normalise ─▶ validate ─▶ match ─▶ upsert places + place_sources
      ─▶ record ingest_run stats
```

**Matching** (`packages/ingest/src/match.ts`, tested in `match.test.ts`):

1. By `(source, source_id)`: re-running an import updates its own records.
2. For a record the source hasn't sent before, against places _from other
   sources_: same kind of place (an ATM never merges into its bank branch, a
   hospital never into its pharmacy), close enough (40 m for ATMs, up to 300 m
   for campuses), and names that agree (one name's distinctive words all in
   the other's, or trigram similarity ≥ 0.7). Generic names ("ATM") only match
   within 25 m.
3. Otherwise a new place.

A match links the source to the place, keeps the other name in `alt_names`,
fills missing attributes (never overwrites), raises confidence and marks the
place `corroborated`. A place with several sources keeps its name, category
and location when one of them changes; a source-priority rule (official
registers over crowd data) is the next step.

Today: OSM boundaries, localities, finance, education, places of worship,
health, and emergency/government/justice via the Overpass API. `pnpm ingest all` runs everything in order.
Next: OSM hourly replication (osm2pgsql), Overture places, Bank of Ghana
register, GES/HeFRA lists, brand locators, partner uploads, user reports.
Scheduled with BullMQ repeatable jobs (and GitHub Actions for heavy weekly
jobs).

## Scaling plan

| Stage   | Traffic       | Setup                                                            |
| ------- | ------------- | ---------------------------------------------------------------- |
| Launch  | < ~1M req/day | 1 API container, Postgres, Cloudflare                            |
| Growing | millions/day  | 2–3 API containers, Redis rate limits, PgBouncer, 1 read replica |
| Large   | 50k+ req/s    | Autoscaled API, several replicas, aggressive edge caching        |

Bulk downloads (CSV, GeoJSON, GeoParquet) and map tiles (PMTiles) are static
files on object storage and never touch the API.

## Licensing

- Code: MIT.
- Data: records derived from OpenStreetMap are © OpenStreetMap contributors
  under ODbL. Every record keeps its source and license in `place_sources`.
