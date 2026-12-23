<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logo-dark.svg">
    <img src="docs/brand/logo-light.svg" alt="PlacesGH" height="48">
  </picture>
</h1>

**An open dataset and API for places in Ghana.**

It lists schools, churches, mosques, banks, ATMs, hospitals, clinics, pharmacies, police stations, courts, government offices, markets, hotels and more. Each place sits in its region, district and town or neighbourhood.

PlacesGH is an independent open-source project, not affiliated with or endorsed by the Government of Ghana.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/hero-dark.webp">
  <img src="docs/images/hero-light.webp" alt="The PlacesGH website: every place in Ghana, one open API">
</picture>

<table>
  <tr>
    <td width="72%"><img src="docs/images/live-map.webp" alt="The live map: schools near Accra on satellite imagery, listed nearest first"></td>
    <td width="28%"><img src="docs/images/phone.webp" alt="The live map on a phone, with a place card open above the list"></td>
  </tr>
  <tr>
    <td align="center">Try the API on a live map</td>
    <td align="center">It works on phones too</td>
  </tr>
</table>

## What's inside

Live counts for every kind of place come from the API at `GET /v1/stats`, and the website shows them too.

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

Pages use cursors. Responses are cached in Redis with an in-memory fallback. Each client has a per-minute request limit, set with `RATE_LIMIT_PER_MINUTE`. While the API is running, the full OpenAPI reference is at `/docs`.

<img src="docs/images/api-docs.webp" alt="The API reference at /docs, with example requests">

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

## Getting started

There are two ways to run PlacesGH:

- **Just use the API:** you only need Docker. Pick this to try the API or host your own copy.
- **Work on the code:** you need Docker, Node.js and pnpm. Pick this to change the API, the website or the data imports.

### 1. Install what you need

| Tool | Version | Needed for | Check it | Get it |
| --- | --- | --- | --- | --- |
| Docker | Any recent | Both ways | `docker --version` | [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Mac, Windows, Linux) |
| Git | Any | Both ways | `git --version` | [git-scm.com](https://git-scm.com/downloads) |
| Node.js | 22 or newer | Working on the code | `node --version` | [nodejs.org](https://nodejs.org/) (LTS), or `nvm install` in this folder |
| pnpm | 10 | Working on the code | `pnpm --version` | Run `corepack enable`; it comes with Node.js |

Open Docker Desktop once after installing it, and keep it running: the commands below need it.

### 2a. Just use the API (Docker only)

```bash
git clone https://github.com/albertdugba/placesgh.git
cd placesgh
docker compose up
```

The first run loads the data into the database. That's quick when a [data snapshot](https://github.com/albertdugba/placesgh/releases) has been published, and slower when it has to import everything from the open sources. Later runs start straight away.

When the log says `PlacesGH API on http://localhost:3000`, open:

- http://localhost:3000/docs for the API reference, where you can try every endpoint
- http://localhost:3000/v1/schools?near=5.6037,-0.187 for an example request

Press `Ctrl+C` to stop it. Run `docker compose up` again to start it; your data is kept. To delete the data and load it again from scratch, run `docker compose down -v`.

### 2b. Work on the code

```bash
git clone https://github.com/albertdugba/placesgh.git
cd placesgh
pnpm install          # installs everything the project needs
cp .env.example .env  # your local settings; the defaults work as they are
pnpm services:up      # starts the database and Redis in Docker
pnpm db:migrate       # creates the tables
pnpm db:seed          # adds the regions
pnpm ingest all       # imports boundaries, towns and every place (takes a while)
pnpm dev              # starts the API and the website
```

Then open:

- http://localhost:3000/docs for the API, which restarts by itself when you save a file
- http://localhost:4321 for the website

You only need the import steps once. After that, `pnpm services:up` and `pnpm dev` are all it takes. `pnpm services:down` stops the database and Redis.

**The website's map:** it works without any setup, using free OpenFreeMap tiles. For the satellite view, put a free public [Mapbox token](https://account.mapbox.com/access-tokens/) in `apps/web/.env`:

```bash
PUBLIC_MAPBOX_TOKEN=pk.your-token
```

**Before you open a pull request,** run `pnpm typecheck` and `pnpm test`.

### If something goes wrong

| What you see | What to do |
| --- | --- |
| `Cannot connect to the Docker daemon` | Docker Desktop isn't running. Open it and wait until it says it's running. |
| `port is already allocated` or `address already in use` | Something else uses that port. Pick another, for example `API_PORT=3001 docker compose up`. For the database and Redis, set `POSTGRES_PORT` or `REDIS_PORT` the same way. |
| `pnpm: command not found` | Run `corepack enable`, then open a new terminal. |
| `Unsupported engine` or odd errors during `pnpm install` | Your Node.js is too old. Check with `node --version`; you need 22 or newer. |
| The API says it can't reach the database | Run `pnpm services:up` first, and check that `.env` exists (`cp .env.example .env`). |
| The data looks wrong or half-imported | Start clean: `docker compose down -v`, then follow the steps again. |

### Docker settings

These go before the command, as in `API_PORT=3001 docker compose up`, or in `.env`.

| Variable | What it does |
| --- | --- |
| `API_PORT`, `POSTGRES_PORT`, `REDIS_PORT` | Ports on your machine (defaults 3000, 5435, 6381) |
| `PLACESGH_SNAPSHOT_URL` | Where to fetch the snapshot. Set it empty to always import from the sources |
| `PLACESGH_TAG` | Which image to run: `latest` (default), a version such as `1.2.0`, or `sha-<commit>` |

`docker compose pull` fetches the newest image. If you changed the code, `docker compose up --build` runs your own build instead.

**Publishing the image:** [`.github/workflows/docker.yml`](.github/workflows/docker.yml) builds it for amd64 and arm64. It pushes `latest` on every push to `main`, and a version tag such as `1.2.0` when you push a `v1.2.0` tag. Pull requests that touch the Dockerfile only check that it builds.

**Publishing a new snapshot:** run `pnpm db:snapshot`, then attach `snapshots/placesgh-data.sql.gz` to a new GitHub release. The snapshot holds places, towns, areas and their sources. It leaves out place suggestions and reports, which people send in.

### Working with the data

```bash
pnpm ingest                                         # list the tasks
pnpm ingest osm-health                              # run one source
pnpm --filter @placesgh/ingest dry-run osm-public   # see what an import would change
pnpm --filter @placesgh/ingest merge-duplicates     # find places mapped twice
pnpm --filter @placesgh/ingest verify:pharmacies    # check pharmacies against the register
pnpm --filter @placesgh/ingest reports              # review problems people report
pnpm --filter @placesgh/ingest suggestions          # review places people add
```

An import never overwrites blindly:

1. A record is first matched by its source ID.
2. If that fails, it is matched by name and distance.
3. A record that is close to an existing place but not a sure match is held back for review instead of being added.

Fields a reviewed correction changed are locked: imports leave them alone.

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

- Report a wrong place: **Report a problem** on the map, `POST /v1/places/{id}/reports`, or the "A place is wrong" issue template.
- Add a missing place: **Add** on the map, or `POST /v1/suggestions`.
- Fix a place in OpenStreetMap; the fix reaches PlacesGH on the next import.
- Add a category, or an openly licensed data source.

Every report and suggestion opens a labelled GitHub issue, and a maintainer decides by commenting `/accept` or `/reject <reason>` (or locally with `pnpm reports`, `pnpm suggestions`). An accepted fix locks the fields it changed, so imports never undo it.

## License

The code is under the [MIT licence](LICENSE).

Places from OpenStreetMap are © OpenStreetMap contributors and available under the [ODbL](https://opendatacommons.org/licenses/odbl/). Ministry of Health records are under CC BY 4.0. `GET /v1/places/{id}` lists the sources for each place.
