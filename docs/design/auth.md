# Auth, API keys, rate limiting & caching — implementation plan

> Status: **planned** · Owner: Albert · Last updated: 2026-12-24
>
> Adds accounts + API keys to the PlacesGH API. The API becomes **key-required for
> reads**; the open dataset stays open through downloadable ODbL dumps. Built on
> [better-auth](https://better-auth.com) (GitHub OAuth + API-key plugin), on the
> existing Hono + Drizzle (postgres.js) + Redis stack, deployed on Dekka.

---

## 1. Decisions (locked)

| #   | Decision                                                                            | Why                                                                                 |
| --- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| D1  | **Key-required reads** — every `GET /v1/*` needs a valid API key                    | Accountability + revocation; clean per-key tiers; removes the shared-NAT IP problem |
| D2  | **GitHub OAuth** for signup → dashboard → mint keys; no email/password              | GitHub supplies the email; no mail infra to stand up                                |
| D3  | **better-auth** (not roll-your-own)                                                 | First-class Hono + Drizzle support; API-key plugin + sessions out of the box        |
| D4  | **One migration pipeline** — auth tables live in Drizzle, migrated with drizzle-kit | Single schema history; no second `better-auth migrate` source of truth              |
| D5  | **Keep Hono on Node/Dekka**                                                         | Compute co-located with PostGIS in Ghana for Ghana users; edge would be slower      |
| D6  | **Reads stay cacheable** by decoupling the cache key from the API key               | Don't trade caching away for the gate                                               |
| D7  | **Origin-locked demo key** for the site's playground + Scalar docs                  | Our own browser surfaces need to call the gated API                                 |
| D8  | **ODbL data dumps** as the no-key open path                                         | Open _data_, gated _API_ — mission intact                                           |

---

## 2. Architecture

- **better-auth lives in `apps/api`** (that's where the DB connection is). One `auth`
  instance wired to the shared [`db`](../../apps/api/src/lib/db.ts), mounted in
  [`app.ts`](../../apps/api/src/app.ts).
- **Two credentials, two audiences:**
  - **Session cookie** (GitHub OAuth) → the Astro website dashboard.
  - **API key** (`pgh_live_…`) → programmatic access _and_ every read.
- **Read request lifecycle:**

  ```
  client ──▶ Cloudflare (edge)
               │  • require a key to enter (WAF/Worker)
               │  • cache key = normalized URL, NOT the API key
               ▼
            Hono @ Dekka
               │  • requireApiKey: validate via Redis (fallback Postgres), attach tier
               │  • rate-limit keyed by API-key id + tier
               │  • Redis response-cache for expensive geo/search
               ▼
            PostGIS
  ```

- **Key rule for caching:** the response body is identical for every valid key, so the
  cache key is the normalized URL only. The key gates entry and picks the rate tier; it
  never varies the body (see §7).

---

## 3. Data model

better-auth needs `user`, `session`, `account`, `verification`, and `apikey` (API-key
plugin). They go in [`packages/db/src/schema.ts`](../../packages/db/src/schema.ts)
following the existing house style — `text` ids, snake_case columns, the `timestamps`
helper, explicit indexes.

- **IDs** follow [`ids.ts`](../../packages/db/src/ids.ts): `{prefix}_{12×crockford}`.
  Add `newUserId = idWithPrefix('gh_usr')`, `gh_ses`, `gh_act`, `gh_key`. Wire
  better-auth's `advanced.database.generateId` to these so rows match the rest of the DB.
- **API key secret** is separate from the key _row id_: the shown-once secret is
  `pgh_live_…` (random, high-entropy); only its **hash** is stored (better-auth handles
  hashing). The row id is `gh_key_…`.
- **Generate, don't hand-write:** run `npx @better-auth/cli generate` to emit the Drizzle
  tables, fold them into `schema.ts` (adjust to snake_case + `timestamps`), then
  `pnpm db:generate` → review SQL → `pnpm db:migrate`.

Tables (shape, not final):

| table          | key columns                                                                                                 | notes                                 |
| -------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| `user`         | `id`, `email`, `name`, `image`, `github_login`                                                              | one row per GitHub signup             |
| `session`      | `id`, `user_id`, `token`, `expires_at`, `ip`, `user_agent`                                                  | cookie sessions for the web dashboard |
| `account`      | `id`, `user_id`, `provider_id`, `account_id`, tokens                                                        | the GitHub OAuth link                 |
| `verification` | `id`, `identifier`, `value`, `expires_at`                                                                   | OAuth state/flow storage              |
| `apikey`       | `id` (`gh_key_…`), `user_id`, `name`, `key_hash`, `prefix`, `tier`, `enabled`, `last_used_at`, `expires_at` | `tier` drives rate limits (§6)        |

> ⚠️ **snake_case adapter mapping.** The Drizzle client sets `casing: 'snake_case'`
> ([`client.ts`](../../packages/db/src/client.ts)). The drizzleAdapter must be configured
> `provider: 'pg'` with field→column mapping that matches, or lookups silently miss. Verify
> with a round-trip test in Phase 1.

---

## 4. Environment variables

Add to [`apps/api/src/env.ts`](../../apps/api/src/env.ts) (zod-validated) and `.env.example`:

| var                                         | purpose                                                                |
| ------------------------------------------- | ---------------------------------------------------------------------- |
| `BETTER_AUTH_SECRET`                        | signing secret (required)                                              |
| `BETTER_AUTH_URL`                           | = `PUBLIC_API_URL` (e.g. `https://api.placesgh.dev`)                   |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | the **OAuth App** (new — _not_ the review bot's `GITHUB_TOKEN`)        |
| `WEB_ORIGIN`                                | `https://placesgh.dev` (+ localhost in dev) for CORS + trusted origins |
| `DEMO_API_KEY`                              | the origin-locked key the website's playground/docs use (§7)           |

> ⚠️ Keep `GITHUB_TOKEN` (review bot / Octokit) distinct from the OAuth App credentials.
> They are different GitHub apps with different scopes.

---

## 5. Phased plan

### Phase 1 — Foundation (no route protection yet)

- Add deps: `better-auth` (api), `@better-auth/cli` (dev).
- Env vars (§4). Register a GitHub **OAuth App**, callback
  `https://api.placesgh.dev/v1/auth/callback/github` (+ a localhost dev app).
- `apps/api/src/lib/auth.ts`: the `auth` instance — drizzleAdapter(db, snake_case),
  `socialProviders.github`, `apiKey()` plugin, `advanced.database.generateId` → `ids.ts`,
  `advanced.crossSubDomainCookies` (§8), `trustedOrigins: [WEB_ORIGIN, localhost]`.
- Tables → migration (§3).
- Mount in [`app.ts`](../../apps/api/src/app.ts): `app.on(['GET','POST'], '/v1/auth/*', c => auth.handler(c.req.raw))`.
- **Smoke test:** GitHub sign-in in the browser creates a `user` + `session`; mint a key via the plugin; verify it. No `/v1` endpoint is gated yet.

### Phase 2 — Key verification + Redis cache + tiered limits

- `apps/api/src/middleware/require-api-key.ts`: read `Authorization: Bearer pgh_…`
  (or `x-api-key`), validate via **Redis first** (`key_hash → {userId, tier, enabled}`,
  short TTL), fall back to Postgres on miss and backfill Redis. Reject with `401`
  (`missing_key` / `invalid_key`) when absent/invalid. Attach `c.set('apiKey', …)`.
  **Never a Postgres round-trip per read.**
- Apply to the read surface in `app.ts`: `app.use('/v1/*', requireApiKey())` — _after_
  `cors`/`requestId`, _before_ `rateLimit`. Exempt `/v1/auth/*` and `/health`.
- Extend [`rate-limit.ts`](../../apps/api/src/middleware/rate-limit.ts): key off
  `apiKey.id` (not IP) with `points` from the tier (§6); keep IP as the fallback for
  unauthenticated surfaces (auth endpoints, signup abuse). Reuse the exported `redis`.
  Add a second **daily quota** limiter per key.

### Phase 3 — Caching reconciliation

- **Edge (Cloudflare):** Cache Rule on `/v1/*` reads → cache key = URL only (ignore the
  `Authorization` header); a WAF/Worker rule requires a key to pass. "Key to enter,
  everyone with one shares the cache."
- **Origin:** add a Redis **response-cache** for expensive geo/search (normalized URL key,
  short TTL + SWR), independent of which key asked. Keep
  [`memoryCache`](../../apps/api/src/middleware/memory-cache.ts) for tiny hot sets and
  [`publicCache`](../../apps/api/src/middleware/public-cache.ts) headers as-is.
- **Cardinality:** snap `near=lat,lng` to a grid (round to 3 dp ≈ 110 m) before the cache
  key so geo reads actually hit cache.

### Phase 4 — Website (Astro on Workers)

- `better-auth/client` pointed at `https://api.placesgh.dev`, fetches with
  `credentials: 'include'`.
- "Sign in with GitHub" → `authClient.signIn.social({ provider: 'github' })`.
- **Dashboard:** list/create/revoke API keys (apiKey plugin client); key shown once.
- **Demo key:** the playground ([`Playground.astro`](../../apps/web/src/components/Playground.astro))
  and Scalar docs send `DEMO_API_KEY`. Scope it hard server-side: origin/referer-locked,
  low tier, read-only. It's visible in the browser by design — scoping, not secrecy,
  contains it.

### Phase 5 — Open data path (ODbL dumps)

- Build on [`docker/snapshot.sh`](../../docker/snapshot.sh): generate periodic
  `places`/`areas` exports (GeoJSON + CSV) with the ODbL notice.
- Publish from the site as static downloads (no key). This is the open-data guarantee that
  balances the gated API; link it from the docs and landing page.

### Phase 6 — Rollout

- Secrets on Dekka; run the migration; register the production OAuth App.
- Cloudflare: confirm `api.placesgh.dev` is proxied; add the cache + key rules (§3/§7).
- **Grace window:** ship key-optional first (warn on missing key via header), announce,
  then flip to key-required after the deprecation window. Update the SDK + docs to send a
  key.

---

## 6. Rate-limit tiers

Keyed by `apiKey.id`; `points`/quota from `apikey.tier`. Weight expensive endpoints
(geo/search) heavier via variable `consume`. Writes (suggestions/reports) limited
separately and more strictly.

No paid tier — this is an open project. A key gives you the `free` budget,
counted per key; `demo` is the website's own origin-locked key; keyless traffic
is throttled per IP and (once required) blocked, with the ODbL dumps as the open
path.

| tier    | per-minute | daily | notes                                |
| ------- | ---------- | ----- | ------------------------------------ |
| keyless | 60         | —     | per IP; blocked once key-required    |
| `demo`  | 30         | 5k    | origin-locked; the website's own key |
| `free`  | 120        | 20k   | every signed-in key                  |
| writes  | 10 / min   | —     | suggestions, reports                 |

Standard headers already emitted (`RateLimit-*`, `Retry-After`) — keep them.

---

## 7. Caching rules (summary)

- Body is **identical for every valid key** → cache key = normalized URL, never the key.
- Cache hits don't touch Dekka/PostGIS → they're cheap; the thing we protect is the
  **miss** path.
- Edge caches despite the `Authorization` header (explicit Cache Rule); origin keeps a
  Redis response-cache for misses.
- `near` coordinates snapped to a grid to collapse URL cardinality.

---

## 8. Cross-subdomain cookies

`placesgh.dev` and `api.placesgh.dev` are the **same site** (same registrable domain), so:

- Session cookie: `Domain=.placesgh.dev`, `SameSite=Lax`, `Secure`, `HttpOnly`. No
  `SameSite=None` needed.
- better-auth: set `advanced.crossSubDomainCookies.enabled = true`, `domain: '.placesgh.dev'`.
- CORS split in `app.ts`: `/v1/auth/*` + write routes → `cors({ origin: [WEB_ORIGIN, localhost], credentials: true })`; public reads keep the existing permissive `cors()`.

---

## 9. Security notes

- Only the **hash** of the key secret is stored; the plaintext is shown once at creation.
- Validate keys from **Redis**, backfilled from Postgres — no DB lookup per request.
- Revocation = set `apikey.enabled = false` + evict the Redis entry; takes effect within
  the cache TTL.
- Demo key: origin/referer-locked, read-only, lowest tier; rotate on abuse.
- Reads and writes both behind a key; writes additionally require a session or a
  write-scoped key, and attribute to `user_id` (replacing anonymous `client-hash`).

---

## 10. Testing

- Adapter round-trip (snake_case) — create/read a user + key through better-auth.
- `requireApiKey`: missing / invalid / disabled / valid; Redis-hit vs Postgres-fallback.
- Rate limit: tier points, daily quota, write limiter, header correctness.
- Cache: identical body across two different valid keys; grid-snapping of `near`.
- E2E: GitHub sign-in → mint key → call `/v1/places` with it → revoke → 401.

---

## 11. Risks / gotchas

- **snake_case adapter** mapping (§3) — the most likely silent failure.
- **DB-per-request** if the Redis key cache is skipped — would tank read latency.
- **Demo key exposure** — it's public; rely on scoping, not secrecy.
- **Cache/key coupling** — if the edge keys cache on `Authorization`, hit rate collapses.
- **OAuth App vs review bot** credential mix-up (§4).
- **SDK/docs breakage** at flip time — ship the grace window (Phase 6).

---

## 12. Open decisions

1. Key transport on reads: `Authorization: Bearer` vs `x-api-key` (affects the edge
   cache-rule config). Leaning `Authorization` + explicit Cache Rule.
2. Is `api.placesgh.dev` already proxied through Cloudflare? Determines how much of §3/§7
   is config vs new setup.
3. Demo-key vs Worker-proxy for the playground (plan assumes demo-key).
4. Dump cadence + formats for Phase 5 (GeoJSON + CSV assumed).
