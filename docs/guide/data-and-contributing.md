# Data & contributing

## Where the data comes from

PlacesGH merges several **open** sources — it never copies from Google, Apple or other proprietary maps.

| Source                                                                                | What it provides                                                   | Licence             |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------- |
| [OpenStreetMap](https://www.openstreetmap.org) (via Overpass)                         | Most places, their tags and boundaries                             | ODbL                |
| [Overture Maps](https://overturemaps.org)                                             | Additional places                                                  | CDLA Permissive 2.0 |
| [Ministry of Health facility list](https://data.gov.gh/dataset/health-facility-ghana) | Hospitals, clinics, CHPS                                           | CC BY 4.0           |
| [Community files](../../data/community)                                               | Fixes and additions by pull request                                | ODbL                |
| Curated registers                                                                     | Bank of Ghana (institutions), Pharmacy Council (pharmacy licences) | reference only      |

Each place lists its own sources at `GET /v1/places/{id}`. The dataset as a whole is **ODbL** (OpenStreetMap-derived); the code is **MIT**.

## Found a mistake? Here's how to fix it

**If it's wrong in OpenStreetMap** (a wrong name, location, or a missing place that belongs on the map), fix it **at the source, on [openstreetmap.org](https://www.openstreetmap.org)** — not in this repo. PlacesGH re-imports from OSM, so your correction flows in automatically on the next ingest, and everyone else using OSM benefits too.

**If OSM can't hold it, or you need to override a bad record**, add or correct it in a **community file**:

1. Edit a `.geojson` file in [`data/community/`](../../data/community) (one feature per place).
2. Each feature needs a `category` (a valid id) and may carry only that category's attributes.
3. Open a pull request. CI checks the GeoJSON is valid, in Ghana, and uses known categories.

**From the live map**, use **Report a problem** or **Add** — these open the same community flow for you.

Community-added places are labelled so they're easy to tell apart, and they merge with the rest by name and distance like any other source.

## How a place gets in

Briefly: the taxonomy's OSM tags drive a targeted Overpass query → each result is normalized to one shape → validated (named, known category, inside Ghana) → matched against existing places (same source id, then name + distance) and either merged, held back as a likely duplicate, or added → assigned its region/district/town. See [ARCHITECTURE.md](../ARCHITECTURE.md) for the full pipeline.

Next: **[Self-hosting](self-hosting.md)**.
