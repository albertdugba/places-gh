# Filtering & search

Every list endpoint (`/v1/schools`, `/v1/banks`, `/v1/places`, …) accepts the same core parameters, plus a few of its own.

## Core parameters

| Parameter                                            | Example                | What it does                                                                    |
| ---------------------------------------------------- | ---------------------- | ------------------------------------------------------------------------------- |
| `near`                                               | `5.6037,-0.1870`       | Sort by distance from a point, closest first. Adds `distance_m` to each result. |
| `radius`                                             | `5000`                 | Metres to search when `near` is set. Default **2,000**, max **50,000**.         |
| `q`                                                  | `achimota`             | Search by name, tolerant of typos.                                              |
| `region` / `district` / `locality` / `neighbourhood` | `greater-accra`        | Restrict to an area (id or slug).                                               |
| `min_confidence`                                     | `0.7`                  | Only places at least this confident (0–1).                                      |
| `include_unverified`                                 | `false`                | Drop single-source places.                                                      |
| `updated_since`                                      | `2026-12-01T00:00:00Z` | Only places changed since then (for syncing).                                   |
| `limit`, `cursor`                                    | `50`                   | Page size (max 100) and the page cursor.                                        |

Endpoint-specific filters are listed per endpoint in the [reference](https://docs.placesgh.dev) — e.g. `/v1/banks?bank=ecobank`, `/v1/schools?level=shs`, `/v1/churches?denomination=methodist`.

## `near` searches _inside Ghana_

`near` both **sorts by distance and filters to within `radius`**. The dataset is Ghana-only, so a point outside Ghana (say, in the UK) returns an empty page — there's nothing within 50 km of it. The API never uses _your_ location; it only uses the coordinates you pass.

```bash
# Works — a point in Ghana
curl "https://api.placesgh.dev/v1/banks?near=5.5576,-0.1744&radius=3000"

# To browse from anywhere, filter by area or name instead of near
curl "https://api.placesgh.dev/v1/banks?region=greater-accra"
curl "https://api.placesgh.dev/v1/banks?q=ecobank"
```

## Pagination

List responses carry `next_cursor`. Pass it back as `cursor` for the next page; `null` means you've reached the end. (Cursors aren't used together with `near` or `q`.)

```bash
curl "https://api.placesgh.dev/v1/schools?region=ashanti&limit=100"
# → { "data": [...], "next_cursor": "eyJpZ..." }
curl "https://api.placesgh.dev/v1/schools?region=ashanti&limit=100&cursor=eyJpZ..."
```

The [SDK](sdk.md) returns the same `{ data, next_cursor }` shape, so you pass the cursor back the same way.

Next: **[TypeScript SDK](sdk.md)**.
