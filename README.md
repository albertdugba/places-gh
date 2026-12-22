# PlacesGH

**An open dataset and API for places in Ghana.**

It lists schools, churches, mosques, banks, ATMs, hospitals, clinics, pharmacies, police stations, courts, government offices, markets, hotels and more. Each place sits in one of the 16 regions, 261 districts and 9,000+ cities, towns, villages and neighbourhoods.

PlacesGH is an independent open-source project, not affiliated with or endorsed by the Government of Ghana.

<p align="center">
  <img src="apps/web/public/og.png" alt="PlacesGH: a map of places across Ghana" width="720">
</p>

## What's inside

| Places | Count |
| --- | ---: |
| All places | 19,766 |
| Schools (755 SHS, 98 universities) | 4,219 |
| Churches · Mosques | 5,389 · 321 |
| Health facilities (468 hospitals, 911 pharmacies) | 3,452 |
| Banks · ATMs | 1,401 · 419 |
| Public services (307 police stations, 68 courts) | 1,739 |
| Tourism (832 hotels, 130 heritage sites) | 1,813 |
| Towns and neighbourhoods | 9,088 |

The counts come from `apps/web/src/data/stats.json`. Run `pnpm --filter @placesgh/web data` to refresh them.

**Every record says where it came from.** Each place lists its sources and a confidence score. A place found in more than one source is merged into one record, not listed twice. `GET /v1/places/{id}` shows the full record.

### Where the data comes from

| Source | Licence | What it gives |
| --- | --- | --- |
| [OpenStreetMap](https://www.openstreetmap.org) | ODbL | Most places, plus region and district boundaries |
| [Overture Maps](https://overturemaps.org) | CDLA Permissive 2.0 | Extra places and their categories |
| [Ministry of Health facility list](https://data.gov.gh/dataset/health-facility-ghana) | CC BY 4.0 | Hospitals, clinics and CHPS compounds |
| Pharmacy Council register | Used only to check | Checks that each pharmacy holds a licence; no names or addresses are copied |

Lists marked "All Rights Reserved" are never imported. The project uses them only as checklists to find gaps, then fills those gaps from open sources.

## The API

Every list endpoint takes the same filters:

- `near=lat,lng` sorts places by distance.
- `q=` runs a search that tolerates typos.
- `region=`, `district=`, `locality=` and `neighbourhood=` limit results to an area.

| Endpoint | Filters of its own |
| --- | --- |
| `/v1/schools` | `level` (crèche to university, TVET) |
| `/v1/churches`, `/v1/mosques` | `denomination` |
| `/v1/banks`, `/v1/atms`, `/v1/forex-bureaus` | `bank` |
| `/v1/hospitals` | `ownership`, `emergency` |
| `/v1/clinics` | `type` (e.g. `chps`), `ownership` |
| `/v1/pharmacies` | `type` |
| `/v1/emergency` | `type` (`police`, `fire`, `ambulance`) |
| `/v1/government` | `type`, `agency` |
| `/v1/courts` | `level` |
| `/v1/tourism`, `/v1/markets` | `type` |
| `/v1/telecom` | `network` |
| `/v1/places`, `/v1/places/{id}` | `category` |
| `/v1/regions`, `/v1/districts`, `/v1/localities` | `region`, `type` |
| `/v1/where?lat=&lng=` | Returns the region, district and town at a point |

Pages use cursors. Responses are cached in Redis with an in-memory fallback. Each client gets 60 requests a minute by default; change this with `RATE_LIMIT_PER_MINUTE`. While the API is running, the full OpenAPI reference is at `/docs`.

```bash
curl "localhost:3000/v1/atms?near=5.6216,-0.1735&bank=ecobank"       # closest Ecobank ATMs
curl "localhost:3000/v1/schools?level=shs&district=ho-municipal"       # SHS in Ho
curl "localhost:3000/v1/clinics?type=chps&region=northern"            # CHPS compounds
curl "localhost:3000/v1/courts?level=high&region=ashanti"             # High Courts in Ashanti
curl "localhost:3000/v1/schools?q=prempeh"                             # typo-tolerant search
curl "localhost:3000/v1/where?lat=5.6505&lng=-0.1862"                  # what's at this point?
```

### TypeScript SDK

`@placesgh/sdk` takes its types straight from the API's OpenAPI document, so the client can't drift from the server.

```ts
import { createClient } from '@placesgh/sdk';

const gh = createClient({ baseUrl: 'http://localhost:3000' });

const hospitals = await gh.hospitals({ near: '6.6885,-1.6244', ownership: 'mission' });
const here = await gh.where(5.6037, -0.187);
```

## Run it with Docker

All you need is Docker:

```bash
git clone https://github.com/albertdugba/places-gh.git && cd places-gh
docker compose up
```

This starts Postgres, Redis and the API on http://localhost:3000 (docs at `/docs`). The app image comes ready-made from `ghcr.io/albertdugba/places-gh`, so nothing is built on your machine. If the image can't be pulled, Compose builds it from the code instead.

On the first run, a one-off `data` container fills the database:

- It downloads the latest data snapshot from the [GitHub releases](https://github.com/albertdugba/places-gh/releases), which takes a few seconds.
- If no snapshot is available, it imports every open source from scratch instead, which takes about 10 minutes.

After that the data lives in a Docker volume, and later runs skip loading. `docker compose down -v` deletes the volume, so the next start loads the data again.

| Variable | What it does |
| --- | --- |
| `API_PORT`, `POSTGRES_PORT`, `REDIS_PORT` | Ports on your machine (defaults 3000, 5435, 6381) |
| `PLACESGH_SNAPSHOT_URL` | Where to fetch the snapshot. Set it empty to always import from the sources |
| `PLACESGH_TAG` | Which image to run: `latest` (default), a version such as `1.2.0`, or `sha-<commit>` |

`docker compose pull` fetches the newest image. If you changed the code, `docker compose up --build` runs your own build instead.

**Publishing the image:** [`.github/workflows/docker.yml`](.github/workflows/docker.yml) builds it for amd64 and arm64. It pushes `latest` on every push to `main`, and a version tag such as `1.2.0` when you push a `v1.2.0` tag. Pull requests that touch the Dockerfile only check that it builds.

**Publishing a new snapshot:** run `pnpm db:snapshot`, then attach `snapshots/placesgh-data.sql.gz` to a new GitHub release. The snapshot holds places, towns, areas and their sources. It leaves out place suggestions and reports, which people send in.

## Run it for development

You need Node 22+, pnpm 10+ and Docker. `pnpm services:up` starts only Postgres and Redis, so the API and site run from your code.

```bash
pnpm install
cp .env.example .env
pnpm services:up      # PostGIS + Redis
pnpm db:migrate
pnpm db:seed          # the 16 regions
pnpm ingest all       # boundaries, towns, then every source (~10 min)
pnpm dev              # API on :3000 (docs at /docs), site on :4321
```

The site's map needs a public Mapbox token: set `PUBLIC_MAPBOX_TOKEN` in `apps/web/.env`.

### Working with the data

```bash
pnpm ingest                                         # list the tasks
pnpm ingest osm-health                              # run one source
pnpm --filter @placesgh/ingest dry-run osm-public   # see what an import would change
pnpm --filter @placesgh/ingest merge-duplicates     # find places mapped twice
pnpm --filter @placesgh/ingest verify:pharmacies    # check pharmacies against the register
```

An import never overwrites blindly:

1. A record is first matched by its source ID.
2. If that fails, it is matched by name and distance.
3. A record that is close to an existing place but not a sure match is held back for review instead of being added.

## Repo layout

| Path | What |
| --- | --- |
| `apps/api` | Hono + Zod OpenAPI (routes → service → repository) |
| `apps/web` | Astro site with a live map and an API playground |
| `packages/db` | Drizzle schema, PostGIS migrations, seeds |
| `packages/categories` | Category taxonomy in YAML, with branch and denomination matching |
| `packages/ingest` | One file per data source, plus matching, merging and dry runs |
| `packages/sdk` | Typed client |
| `docs/` | [Architecture](docs/ARCHITECTURE.md) |

Run `pnpm test`, `pnpm typecheck` and `pnpm lint` before opening a pull request.

## Contributing

Pull requests are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md). The easiest ways to help:

- Add a category.
- Add an openly licensed data source.
- Fix a place in OpenStreetMap; the fix reaches PlacesGH on the next import.

## License

The code is under the [MIT licence](LICENSE).

Places from OpenStreetMap are © OpenStreetMap contributors and available under the [ODbL](https://opendatacommons.org/licenses/odbl/). Ministry of Health records are under CC BY 4.0. `GET /v1/places/{id}` lists the sources for each place.
