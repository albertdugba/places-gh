# PlacesGH — working notes

Open dataset and API for places in Ghana. Turborepo + pnpm. API: Hono + `@hono/zod-openapi` + Drizzle/PostGIS. Site: Astro. Client: `@placesgh/sdk`.

## Code style

- **One function, one job.** Keep functions small and single-purpose. If a function is doing two things, split it.
- **4+ parameters → one typed options object.** When a function takes four or more arguments, pass a single object with a named type — not positional, inline-typed params. Fewer than four positional params is fine.

  ```ts
  // no — 4 positional args with inline types
  function createPlace(name: string, region: string, lat: number, lng: number) {}

  // yes — one options object with a named type
  type CreatePlace = { name: string; region: string; lat: number; lng: number };
  function createPlace(options: CreatePlace) {}
  ```

- **Comments:** keep JSDoc and comments that document a _type_. Don't comment inside function bodies, on consts, or as module/section/inline notes — code should read on its own.
- **Formatting is Biome** (`biome.json`): single quotes, 2-space indent, `lineWidth` 135. Run `pnpm format`. The committed `.vscode/settings.json` formats with Biome on save, so editors don't diverge.

## Before committing

```bash
pnpm lint && pnpm typecheck && pnpm test
```
