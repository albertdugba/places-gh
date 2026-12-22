# Contributing to PlacesGH

Thanks for helping. Most contributions are data, not code, and both are welcome.

## Setup

Follow the Quick start in the [README](README.md). `pnpm lint`,
`pnpm typecheck` and `pnpm test` must pass before you open a pull request.

## Add a category

Edit a YAML file in `packages/categories/categories/`, then run
`pnpm --filter @placesgh/categories build`. The build fails on invalid or
duplicate ids.

## Add a data source

1. Copy `packages/ingest/src/sources/osm-worship.ts` to a new file.
2. Give it a unique `name`, the `license` of the data, and a `fetch()` that
   returns records with `sourceId`, `name`, `category` and `location`.
3. Register it in `packages/ingest/src/sources/index.ts`.
4. Run `pnpm dry-run <name>` in `packages/ingest` first: it shows what would be
   added, matched or held back, and changes nothing. Look at the samples.
5. Run `pnpm ingest <name>` and include the result line in your PR.

Only use sources whose license allows open redistribution, and say which
license in the PR. Scrapers must respect the site's terms and `robots.txt`.

## Change the API

Each feature lives in `apps/api/src/modules/<feature>/`:

- `schemas.ts`: request and response shapes (they generate the OpenAPI docs)
- `routes.ts`: HTTP only
- `service.ts`: rules, no SQL
- `repository.ts`: the only place with database queries
- `mappers.ts`: database rows → public JSON

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) first.

## Change the database

Edit `packages/db/src/schema.ts`, then run `pnpm db:generate` and commit the
new migration in `packages/db/migrations/`.

## Fix wrong data

If a place came from OpenStreetMap (see its `sources`), fix it on
[openstreetmap.org](https://www.openstreetmap.org). That improves the map for
everyone, and PlacesGH picks up the fix on the next import.
