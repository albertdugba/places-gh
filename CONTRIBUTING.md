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

There are three ways, from quickest:

1. **On the map.** Open the place and choose **Report a problem**: closed, wrong
   spot, wrong name, wrong type, listed twice, or something else, with the fix.
   Apps can send the same thing with `POST /v1/places/{id}/reports`.
2. **On OpenStreetMap.** If a place came from OSM (its popup says **Edit on
   OpenStreetMap**, or see its `sources`), fix it on
   [openstreetmap.org](https://www.openstreetmap.org). Every map that uses OSM
   gets the fix, and PlacesGH picks it up on the next import.
3. **As an issue.** Use the "A place is wrong" issue template.

Missing places work the same way: **Add** on the map, or `POST /v1/suggestions`.

Please place pins yourself. Don't copy from Google, Apple or Yandex Maps:
their terms don't allow it.

## Review reports and suggestions

Maintainers review everything people send before the map changes.

**On GitHub (production).** Each report and suggestion opens an issue on this
repository, labelled `report` with its kind (such as `wrong location`), or
`new place` with its category. The issue shows the place, the proposed fix,
map links and possible duplicates. A maintainer decides with a comment:

```text
/accept                      apply the fix, or add the new place
/accept into gh_pl_…         a duplicate: merge it into the place you name
/reject <reason>             decline it; the sender sees the reason
```

The API applies the decision, replies with what changed, adds `accepted` or
`rejected` and closes the issue. Only people with write access can decide;
anyone else's command is ignored. Issues are public: they carry the sender's
note, never their name or anything that identifies them.

**From the command line (local development).** In `packages/ingest`:

```bash
pnpm suggestions                          # missing places waiting for review
pnpm suggestions accept <id>              # add it
pnpm suggestions reject <id> "reason"     # the sender sees the reason

pnpm reports                              # problems waiting for review
pnpm reports accept <id>                  # apply the fix
pnpm reports accept <id> --into <place>   # "listed twice": merge into <place>
pnpm reports reject <id> "reason"
pnpm reports unlock <place> <field>       # let imports change a field again
```

Accepting a report changes the place and **locks** the fields it changed
(`name`, `category`, `location` or `status`), so the next import doesn't undo
it. The fix is recorded as a `correction` source on the place. Reports and
suggestions themselves are never published: snapshots leave them out.

### Setting up GitHub review

Once, for the deployed API:

1. **A token.** GitHub → Settings → Developer settings → Fine-grained tokens →
   Generate. Repository access: only `placesgh`. Permissions: **Issues: Read
   and write**. Nothing else.
2. **A secret.** Any long random string, for example `openssl rand -hex 32`.
3. **The API's settings.** Set `GITHUB_TOKEN`, `GITHUB_WEBHOOK_SECRET` and, if
   the repository isn't `albertdugba/placesgh`, `GITHUB_REPO`.
4. **The webhook.** Repository → Settings → Webhooks → Add webhook. Payload
   URL: `https://<your API>/webhooks/github`. Content type:
   `application/json`. Secret: the same string. Events: **Issue comments**
   only.

Without the token and secret, as in local development, nothing is posted and
the command line is the way to review. Anything sent while GitHub is
unreachable is posted by a sweep that runs every ten minutes.
