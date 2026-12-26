# Scaling and reliability

Measured on 2026-12-26 with the scripts in [`apps/api/load`](../apps/api/load/README.md).
These are laptop numbers for comparing builds, not a promise about production.

**Conditions.** One API process (Node 22) on an 8-core Apple Silicon Mac;
PostgreSQL 16 + PostGIS 3.5 in a container limited to 2 CPUs and 1 GiB; Redis 7;
26,867 places (26,780 active), 717 with alternative names. The load generator ran
on the same machine, with no network latency or TLS. The mix is 30% place by id,
25% nearby, 20% name search, 15% lists, 10% `/v1/where`, with varied inputs.

## Results

| Load (requests/s) | Before: p50 / p95 / p99  | Before: failed | After: p50 / p95 / p99 | After: failed     |
| ----------------- | ------------------------ | -------------- | ---------------------- | ----------------- |
| 40                | 52 / 689 / 1,070 ms      | 2 of 320       | 12 / 48 / 112 ms       | 0 of 200          |
| 80                | 2,204 / 6,733 / 9,500 ms | 88 of 640      | 7 / 28 / 42 ms         | 0 of 400          |
| 150               | 7,533 / 9,807 / 9,956 ms | 622 of 750     | 5 / 22 / 39 ms         | 0 of 750          |
| recovery at 10    | 8,274 / 9,574 / 9,574 ms | 116 of 120     | 21 / 64 / 79 ms        | 0 of 80           |
| 200, sustained    | not run                  |                | 5 / 23 / 41 ms         | 0 of 5,000        |
| 300               | not run                  |                | 4 / 26 / 56 ms         | 0 of 1,800        |
| 500               | not run                  |                | 95 / 252 / 358 ms      | 26% shed with 503 |
| 600               | not run                  |                | 107 / 282 / 367 ms     | 41% shed with 503 |

Steps lasted 5 to 12 s, the sustained run 25 s. Recovery came after 150
requests/s before, and after 600 in the new build.

"Failed" before means timeouts after 10 s and 500s. Latency covers answered
requests only.

At 200 requests/s, p95 per endpoint: place by id 7 ms, name search 23 ms, common
and two-letter words 89 ms, alternative names 42 ms, church searches 24 ms,
nearby 18 ms, nearby within 50 km 43 ms, `/v1/where` 7 ms, lists 8–9 ms.
The targets (300 ms by id, 500 ms for search and nearby) hold at that rate.

The bottleneck is database CPU: about 80% of its 200% at 200 requests/s, and all
of it once requests are shed. The API process stayed under half a core.

## What was wrong

| Problem                                                                                               | Evidence                                                                                              | Fix                                                                     |
| ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Nearby search joined area names to every match, not just the page, on a bad row estimate (2 vs 7,449) | `radius=50000` in Accra: 8.4 s, over the 5 s limit with no load                                       | Pick the page first, then join: 41 ms                                   |
| Alternative names in an `OR` kept name search off the trigram index                                   | 100–145 ms of CPU per search                                                                          | Partial index on places with alternative names: 5–32 ms, 92 ms for `st` |
| The unverified-place check read all of `place_sources` for each list                                  | 7–9 ms per page                                                                                       | One index probe per place: 0.3 ms                                       |
| Category pages walked the whole table for rare categories                                             | 26 ms                                                                                                 | Index usable for category prefixes: 0.1 ms                              |
| JIT compiled plans whose cost Postgres overestimated                                                  | 3–5 ms per wide query; CPU at 200 requests/s was about 134% with it and 81% without (one sample each) | `jit=off` on every connection                                           |
| Requests queued without limit, so the API kept working for clients that had left                      | No recovery after a spike; `/health` silent for 10 s                                                  | 503 with `Retry-After` past `MAX_CONCURRENT_REQUESTS`                   |
| A Redis that accepts connections but doesn't answer hung every `/v1` request                          | No response in 8 s                                                                                    | 200 ms command timeout, then in-memory limits                           |
| The in-process cache was limited by entries, not size                                                 | 1 MB boundary responses × 500 made-up URLs ≈ 500 MB (calculated)                                      | 32 MB cap                                                               |

With Redis stopped, limits still apply but per process: N instances allow up to
N times the limit. With Redis frozen, each request is 0.4 to 0.8 s slower, because each one makes several Redis calls.

## Connection budget

Keep the total under about 80% of the database's `max_connections`:

```
(API instances × 2 during a deploy) × DATABASE_POOL_MAX
  + ingest jobs × 4 + migration 1 + psql and backups 5
```

At the default pool of 10, two instances need up to 50 connections while an
import runs during a deploy. PostgreSQL's default is 100; **check what Dekka
allows** with `SHOW max_connections`. The GitHub review sweep uses the API's own
pool. PgBouncer is not needed until this sum gets close to the limit.

More connections do not add capacity when CPU is the limit: at 300 requests/s,
pools of 4, 10 and 20 all answered everything, and 20 had the worst p95 (93 ms
against 27 for 10). Raise `MAX_CONCURRENT_REQUESTS` only if you see 503s while the
database has CPU to spare. It is per instance, so more instances admit more work.

## CDN and caching

`api.placesgh.dev` answers straight from Dekka: DNS points at its address and
responses carry no CDN headers (checked 2026-12-26). `s-maxage` therefore does
nothing today; only `max-age=60` and ETags help, in clients that cache. Repeating
90% of URLs gave no gain in the load test: place reads are not cached on the server.

Putting Cloudflare in front is the best next step for public traffic. First:

- Add a cache rule for `GET /v1/*`; Cloudflare does not cache JSON by default.
  Leave out `/v1/auth/*` and `/health`.
- Strip `RateLimit-*` from cached answers, or clients see someone else's budget.
- Set `TRUST_PROXY` to include Cloudflare's ranges, or every visitor shares one
  rate limit. Block direct access to the origin.
- Purge after an import. Otherwise answers can be 5 minutes old, and up to a day
  old while revalidating.
- Bypass the cache for requests with `Authorization` or `X-Api-Key`.

Responses to requests that carry an API key must be `private`, or a shared cache
could serve them to clients without one.

## Alerts

Every request logs one JSON line: `id`, `method`, `path`, `params` (names only),
`status`, `ms`, `in_flight`.

| Watch                                  | Alert when                | Usually means                                |
| -------------------------------------- | ------------------------- | -------------------------------------------- |
| `status: 503`                          | over 1% for 5 minutes     | Database CPU is full, or a query is slow     |
| `status: 500`                          | any sustained             | A bug, or the database is unreachable        |
| p95 of `ms`                            | over 300 ms for 5 minutes | Early sign of the above                      |
| `event: redis_down` with no `redis_up` | after 5 minutes           | Limits are per process                       |
| Every request 0.4 to 0.8 s slower      | —                         | Redis is frozen; no event is logged for this |
| `/health` from outside                 | 3 failures in a row       | The API or database is down                  |
| Database CPU, connections, storage     | 70%, 80%, 80%             | Time for a bigger plan                       |

Use `/health/live` for restarts and `/health` for routing traffic, so a database
outage doesn't restart working containers.

## Remaining limits

- One database: if it is down or frozen, reads fail. Requests already waiting on
  a frozen database hang until it returns; the rest get a fast 503.
- Common and two-letter searches still rank thousands of matches (32–92 ms of
  CPU), and cost grows with the data. So does the search of alternative names.
- Many clients can still use up capacity together; shedding treats them equally.
- Not measured: production hardware, network latency, runs longer than half a minute,
  several API instances, or a database larger than memory.
