<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logo-dark.svg">
    <img src="docs/brand/logo-light.svg" alt="PlacesGH" height="48">
  </picture>
</h1>

**An open dataset and API for places in Ghana.**

It lists schools, churches, mosques, banks, savings & loans, microfinance companies, ATMs, hospitals, clinics, pharmacies, police stations, courts, government offices, markets, hotels and more. Each place sits in its region, district and town or neighbourhood.

PlacesGH is an independent open-source project, not affiliated with or endorsed by the Government of Ghana.

<table>
  <tr>
    <td width="72%"><img src="docs/images/live-map-current.jpg" alt="PlacesGH's satellite map showing schools in Accra, with a selected school's details"></td>
    <td width="28%"><img src="docs/images/phone-current.jpg" alt="PlacesGH's mobile map showing nearby schools and search filters"></td>
  </tr>
  <tr>
    <td align="center">Try the API on a live map</td>
    <td align="center">It works on phones too</td>
  </tr>
</table>

## The API

Every list endpoint takes `near=lat,lng` (sort by distance), `q=` (typo-tolerant search) and `region=`, `district=`, `locality=` or `neighbourhood=`.

| Endpoint                                                         | Its own filters                                     |
| ---------------------------------------------------------------- | --------------------------------------------------- |
| `/v1/schools`                                                    | `level`                                             |
| `/v1/churches`, `/v1/mosques`                                    | `denomination`                                      |
| `/v1/banks`, `/v1/atms`, `/v1/forex-bureaus`, `/v1/mobile-money` | `bank`                                              |
| `/v1/hospitals`                                                  | `ownership`, `emergency`                            |
| `/v1/clinics`                                                    | `type`, `ownership`                                 |
| `/v1/pharmacies`                                                 | `type`                                              |
| `/v1/emergency`                                                  | `type` (`police`, `fire`, `ambulance`)              |
| `/v1/government`                                                 | `type`, `agency`                                    |
| `/v1/courts`                                                     | `level`                                             |
| `/v1/accommodation`, `/v1/tourism`, `/v1/markets`                | `type`                                              |
| `/v1/telecom`                                                    | `network`                                           |
| `/v1/workspaces`                                                 | `type` (`coworking`, `hub`, `event_space`), `brand` |
| `/v1/fuel-stations`                                              | `brand`                                             |
| `/v1/libraries`, `/v1/toilets`                                   | None                                                |
| `/v1/places`, `/v1/places/{id}`                                  | `category`                                          |
| `/v1/regions`, `/v1/districts`, `/v1/localities`                 | `region`, `type`                                    |
| `/v1/where?lat=&lng=`                                            | The region, district and town at a point            |

```bash
curl "localhost:3000/v1/atms?near=5.6216,-0.1735&bank=ecobank"
curl "localhost:3000/v1/schools?q=prempeh"
curl "localhost:3000/v1/where?lat=5.6505&lng=-0.1862"
```

The full reference is at [docs.placesgh.dev](https://docs.placesgh.dev), and at `/docs` while the API runs. For a walkthrough — getting started, core concepts, filtering, the SDK and self-hosting — see the **[guide](docs/guide)**.

### API keys

A key is optional. The public API at `https://api.placesgh.dev` works without one, and a free key gives you higher limits. [Get a key](https://placesgh.dev/keys) by signing in with GitHub, then send it with each request:

```bash
curl -H "Authorization: Bearer $PLACESGH_API_KEY" "https://api.placesgh.dev/v1/banks?near=5.6037,-0.1870"
```

Keep your key secret: anyone who has it can use your quota.

## TypeScript SDK

[`@placesgh/sdk`](packages/sdk) is a fully typed client — its types come from the API's own OpenAPI document, so they can't drift from the server. It runs in Node, browsers and edge runtimes, and an API key is optional.

```bash
npm install @placesgh/sdk
```

```ts
import { createClient } from '@placesgh/sdk';

const placesgh = createClient(); // or createClient({ apiKey }) for higher limits

const banks = await placesgh.banks({ near: '5.5576,-0.1744', radius: 3000 }); // near Labone, Accra
const place = await placesgh.places.get('gh_pl_wa2hqstwr429');
```

See [`packages/sdk`](packages/sdk) for every method and the options.

## Run it

You need [Docker](https://www.docker.com/products/docker-desktop/).

```bash
git clone https://github.com/albertdugba/placesgh.git
cd placesgh
docker compose up
```

Open http://localhost:3000/docs. Stop with `Ctrl+C`.

### Work on the code

You also need Node.js 22+ and pnpm (`corepack enable`).

```bash
pnpm install
cp .env.example .env
pnpm services:up
pnpm db:migrate
pnpm db:seed
pnpm ingest all
pnpm dev
```

The API is on http://localhost:3000 and the website on http://localhost:4321. For the satellite map, add a free [Mapbox token](https://account.mapbox.com/access-tokens/) to `apps/web/.env` as `PUBLIC_MAPBOX_TOKEN`.

## Where the data comes from

| Source                                                                                | Licence             |
| ------------------------------------------------------------------------------------- | ------------------- |
| [OpenStreetMap](https://www.openstreetmap.org)                                        | ODbL                |
| [Overture Maps](https://overturemaps.org)                                             | CDLA Permissive 2.0 |
| [Ministry of Health facility list](https://data.gov.gh/dataset/health-facility-ghana) | CC BY 4.0           |
| [Community files](data/community) added by pull request                               | ODbL                |

Every place lists its sources at `GET /v1/places/{id}`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Found a wrong or missing place? Use **Report a problem** or **Add** on the map, or add it to a file in [`data/community/`](data/community).

## License

Code: [MIT](LICENSE). Data from OpenStreetMap: © OpenStreetMap contributors, [ODbL](https://opendatacommons.org/licenses/odbl/).
