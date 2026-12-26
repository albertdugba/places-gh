# Getting started

PlacesGH is a read-only HTTP API over an open dataset of places in Ghana. The public API is at `https://api.placesgh.dev`. You can start **without an API key**; a free one gives you higher limits.

## Your first request

Every place type has a friendly endpoint. Find banks near a point in Accra, closest first:

```bash
curl "https://api.placesgh.dev/v1/banks?near=5.5576,-0.1744&radius=3000"
```

A response is a page of places:

```json
{
  "data": [
    {
      "id": "gh_pl_wa2hqstwr429",
      "name": "GCB Bank",
      "category": "finance.bank",
      "location": { "lat": 5.5571, "lng": -0.1763 },
      "area": {
        "region": { "id": "GH-AA", "name": "Greater Accra" },
        "district": { "id": "gh_ds_q6cpjs91ehrn", "name": "Accra Metropolitan District" },
        "locality": { "id": "gh_lc_kmt11z8kscbq", "name": "Accra" }
      },
      "attributes": { "phone": ["+233302664910"], "website": "https://gcbbank.com.gh" },
      "distance_m": 420,
      "confidence": 0.78,
      "verification": "corroborated"
    }
  ],
  "next_cursor": null
}
```

## A few more

```bash
# Search by name (typo-tolerant)
curl "https://api.placesgh.dev/v1/schools?q=prempeh"

# Nearest government or mission hospitals to Kumasi
curl "https://api.placesgh.dev/v1/hospitals?near=6.6885,-1.6244&ownership=government,mission"

# Which region, district and town is this point in?
curl "https://api.placesgh.dev/v1/where?lat=5.6505&lng=-0.1862"
```

## In TypeScript

```bash
npm install @placesgh/sdk
```

```ts
import { createClient } from '@placesgh/sdk';

const placesgh = createClient();
const banks = await placesgh.banks({ near: '5.5576,-0.1744', radius: 3000 });
```

See the [SDK guide](sdk.md) for more.

## Good to know

- **Ghana only.** `near` finds places _within Ghana_ close to the point you pass — a point outside the country returns nothing (see [Filtering & search](filtering-and-search.md)).
- **Requests are rate-limited**: per IP without a key, per key with one. Cache where you can (responses are cacheable).
- **For higher limits**, [get a free key](https://placesgh.dev/keys) and send it as `Authorization: Bearer <key>`. Keep it secret.
- The **full endpoint reference** with every parameter is at **[docs.placesgh.dev](https://docs.placesgh.dev)**.

Next: **[Core concepts](concepts.md)**.
