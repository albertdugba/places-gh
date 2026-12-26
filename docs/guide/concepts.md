# Core concepts

## Places and categories

Every record is a **place** with a stable id (`gh_pl_…`), a name, a point `location`, and a **category**. Categories are a dotted taxonomy — `finance.bank`, `education.school.shs`, `health.hospital`, `justice.court` — defined in [`packages/categories`](../../packages/categories/categories) and published as one list the API and the importer share.

The friendly endpoints (`/v1/banks`, `/v1/schools`, …) are just filters over categories. `/v1/places?category=finance.bank` is the same data; `/v1/categories` returns the whole tree.

## Areas

Ghana's administrative hierarchy is attached to every place by a point-in-polygon lookup, so you don't have to geocode:

| Level                 | Field                | Example            |
| --------------------- | -------------------- | ------------------ |
| Region (16)           | `area.region`        | Greater Accra      |
| District / MMDA       | `area.district`      | Accra Metropolitan |
| Town / city / village | `area.locality`      | Accra              |
| Neighbourhood         | `area.neighbourhood` | Osu                |

You can filter any list by `region=`, `district=`, `locality=` or `neighbourhood=` (id or slug). `GET /v1/where?lat=&lng=` resolves a raw point to its area.

Every place carries three ways to find it:

- **`address`**: a line to show people, such as `Airport Residential Area, Ayawaso West, Greater Accra`. It starts with the street where one is mapped. It is built from the nearest named areas, so treat it as a guide, not an official postal address.
- **`plus_code`**: an [Open Location Code](https://plus.codes) such as `6CQXGQWM+JR`, accurate to about 14 m. Paste it into Google Maps to find the pin.
- **`directions_url`**: opens directions to the pin in Google Maps.

Some places also carry a **`digital_address`** — a [GhanaPostGPS](https://ghanapostgps.com) code like `GA-183-8164`.

## Confidence and verification

Because the data is merged from several open sources, every place carries two trust signals.

**`confidence`** (0–1) starts from the source that added the place and **rises when an independent source agrees**, via a probabilistic-OR combine (`1 − (1 − a)(1 − b)`, capped at `0.95`). Re-importing the _same_ source does **not** raise it — only independent corroboration does.

**`verification`** is a separate ladder:

- `unverified` — a single source
- `corroborated` — two or more independent sources describe the same place
- `official` — checked against an authoritative register (e.g. a pharmacy matched to the Pharmacy Council)
- `field_verified` — confirmed on the ground

Filter by `min_confidence=` to raise the bar, or `include_unverified=false` to drop single-source places.

## Attributes

`attributes` is an open object that varies by place. Two kinds:

- **Common** (any place): `phone` and `email` (arrays — a place can have several), `website`, `opening_hours`, `wheelchair`.
- **Category-specific**: e.g. a school has `ownership`/`levels`, a hospital has `beds`/`emergency`, a hotel has `stars`/`rooms`.

Banks, savings & loans and microfinance branches also carry an **`institution`** object (name, type, logo path, and — where confirmed — USSD and SWIFT), cross-checked against the Bank of Ghana register.

`GET /v1/places/{id}` additionally returns **`sources`** — where each piece of data came from and under which licence.

Next: **[Filtering & search](filtering-and-search.md)**.
