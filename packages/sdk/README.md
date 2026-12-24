# @placesgh/sdk

TypeScript client for the [PlacesGH API](https://placesgh.dev) — open data on places in Ghana (schools, banks, hospitals, courts, markets and more).

The client is fully typed from the API's own OpenAPI document, so request parameters and responses can't drift from the server. It runs in Node, browsers and edge runtimes (anywhere `fetch` is available).

## Install

```bash
npm install @placesgh/sdk
```

## Quickstart

```ts
import { createClient } from '@placesgh/sdk';

const placesgh = createClient();

// Nearest banks to a point, closest first
const banks = await placesgh.banks({ near: '5.6037,-0.1870', radius: 2000 });
for (const bank of banks.data) {
  console.log(bank.name, bank.attributes.institution?.ussd);
}

// A single place by id
const place = await placesgh.places.get('gh_pl_wa2hqstwr429');

// Which region/district/town is a point in?
const area = await placesgh.where(5.6505, -0.1862);
```

## Configuration

The public API is **open and needs no key** — it's rate-limited per IP, so `createClient()` works on its own.

```ts
const placesgh = createClient({
  baseUrl: 'https://api.placesgh.dev', // default; change it to point at your own deployment
});
```

`createClient` also accepts an `apiKey`, which it sends as `Authorization: Bearer …`. The hosted API does not use it today — it's there for when you self-host PlacesGH behind your own authentication.

## Endpoints

Every list method accepts the shared filters `near`, `q`, `region`, `district`, `locality`, `neighbourhood`, plus its own (see the [API reference](https://docs.placesgh.dev)).

- `places.list(query)`, `places.get(id)`
- `schools`, `churches`, `mosques`
- `banks`, `atms`, `forexBureaus`, `mobileMoney`
- `hospitals`, `clinics`, `pharmacies`
- `emergency`, `government`, `courts`
- `tourism`, `telecom`, `markets`
- `where(lat, lng)`, `regions()`, `districts(query)`, `localities(query)`

## Pagination

List responses carry `next_cursor`. Pass it back as `cursor` to get the next page:

```ts
let cursor: string | undefined;
do {
  const page = await placesgh.schools({ region: 'ashanti', cursor });
  for (const school of page.data) console.log(school.name);
  cursor = page.next_cursor ?? undefined;
} while (cursor);
```

## Errors

Non-2xx responses throw a `PlacesGHError`:

```ts
import { PlacesGHError } from '@placesgh/sdk';

try {
  await placesgh.regions();
} catch (err) {
  if (err instanceof PlacesGHError) {
    console.error(err.status, err.code, err.message);
  }
}
```

## License

[MIT](./LICENSE). Place data from OpenStreetMap is © OpenStreetMap contributors, [ODbL](https://opendatacommons.org/licenses/odbl/).
