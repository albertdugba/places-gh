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

## The API

Every list endpoint takes `near=lat,lng` (sort by distance), `q=` (typo-tolerant search) and `region=`, `district=`, `locality=` or `neighbourhood=`.

| Endpoint | Its own filters |
| --- | --- |
| `/v1/schools` | `level` |
| `/v1/churches`, `/v1/mosques` | `denomination` |
| `/v1/banks`, `/v1/atms`, `/v1/forex-bureaus` | `bank` |
| `/v1/hospitals` | `ownership`, `emergency` |
| `/v1/clinics` | `type`, `ownership` |
| `/v1/pharmacies` | `type` |
| `/v1/emergency` | `type` (`police`, `fire`, `ambulance`) |
| `/v1/government` | `type`, `agency` |
| `/v1/courts` | `level` |
| `/v1/tourism`, `/v1/markets` | `type` |
| `/v1/telecom` | `network` |
| `/v1/places`, `/v1/places/{id}` | `category` |
| `/v1/regions`, `/v1/districts`, `/v1/localities` | `region`, `type` |
| `/v1/where?lat=&lng=` | The region, district and town at a point |

```bash
curl "localhost:3000/v1/atms?near=5.6216,-0.1735&bank=ecobank"
curl "localhost:3000/v1/schools?q=prempeh"
curl "localhost:3000/v1/where?lat=5.6505&lng=-0.1862"
```

The full reference is at `/docs` while the API runs.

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

| Source | Licence |
| --- | --- |
| [OpenStreetMap](https://www.openstreetmap.org) | ODbL |
| [Overture Maps](https://overturemaps.org) | CDLA Permissive 2.0 |
| [Ministry of Health facility list](https://data.gov.gh/dataset/health-facility-ghana) | CC BY 4.0 |
| [Community files](data/community) added by pull request | ODbL |

Every place lists its sources at `GET /v1/places/{id}`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Found a wrong or missing place? Use **Report a problem** or **Add** on the map, or add it to a file in [`data/community/`](data/community).

## License

Code: [MIT](LICENSE). Data from OpenStreetMap: © OpenStreetMap contributors, [ODbL](https://opendatacommons.org/licenses/odbl/).
