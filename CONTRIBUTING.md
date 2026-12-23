# Contributing

Thanks for helping. Set up the project with the steps in the [README](README.md).

## Fix wrong or missing places

- On the map, open the place and choose **Report a problem**, or use **Add** for a missing place.
- If the place came from OpenStreetMap, fix it on [openstreetmap.org](https://www.openstreetmap.org). PlacesGH picks it up on the next import.

Place pins yourself. Don't copy from Google, Apple or Yandex Maps.

## Add places in a file

Add places to any `.geojson` file in [`data/community/`](data/community), or make a new one, and open a pull request. GitHub shows the file as a map, so you can see your pins.

```json
{
  "type": "Feature",
  "geometry": { "type": "Point", "coordinates": [-0.1753, 5.5560] },
  "properties": {
    "name": "Osu Presbyterian Church",
    "category": "religion.church",
    "denomination": "presbyterian",
    "digital_address": "GA-123-4567"
  }
}
```

- `coordinates` are longitude first, then latitude.
- `category` is an id from [`packages/categories/categories/`](packages/categories/categories). Extra properties must be attributes that category lists.
- `digital_address` is optional.
- Two places with the same name in one file each need an `"id"`, such as `"ecobank-atm-adum"`.

Check your file before you push:

```bash
pnpm check:places
```

By adding places you confirm you placed the pins yourself, not from Google, Apple or Yandex Maps, and that they are shared under the [ODbL](https://opendatacommons.org/licenses/odbl/).

## Add a category

Edit a YAML file in `packages/categories/categories/`.

## Add a data source

1. Copy a file in `packages/ingest/src/sources/` and register it in `index.ts` there.
2. Only use data whose licence allows open use, and say which in your pull request.

## Change the API

Each feature lives in `apps/api/src/modules/<feature>/`. See [ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Before a pull request

```bash
pnpm lint && pnpm typecheck && pnpm test
```
