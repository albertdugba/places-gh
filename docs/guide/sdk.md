# TypeScript SDK

[`@placesgh/sdk`](https://www.npmjs.com/package/@placesgh/sdk) is a fully typed client. Its types are generated from the API's own OpenAPI document, so requests and responses can't drift from the server. It runs in Node, browsers and edge runtimes.

```bash
npm install @placesgh/sdk
```

## Quickstart

```ts
import { createClient } from '@placesgh/sdk';

const placesgh = createClient(); // public API, no key needed

const banks = await placesgh.banks({ near: '5.5576,-0.1744', radius: 3000 });
for (const bank of banks.data) {
  console.log(bank.name, bank.attributes.phone);
}

const place = await placesgh.places.get('gh_pl_wa2hqstwr429');
const area = await placesgh.where(5.6505, -0.1862);
```

## Configuration

The public API needs no key. `createClient` takes an optional `baseUrl` (point it at your own deployment) and an `apiKey` (sent as `Authorization: Bearer …`) for when you self-host behind your own auth — the hosted API ignores it.

```ts
const placesgh = createClient({ baseUrl: 'https://api.placesgh.dev' });
```

## Methods

- `places.list(query)`, `places.get(id)`
- `schools`, `churches`, `mosques`
- `banks`, `atms`, `forexBureaus`, `mobileMoney`
- `hospitals`, `clinics`, `pharmacies`
- `emergency`, `government`, `courts`
- `tourism`, `telecom`, `markets`
- `where(lat, lng)`, `regions()`, `districts(query)`, `localities(query)`

Every list method takes the [core parameters](filtering-and-search.md) plus its own.

## Pagination

```ts
let cursor: string | undefined;
do {
  const page = await placesgh.schools({ region: 'ashanti', cursor });
  for (const school of page.data) console.log(school.name);
  cursor = page.next_cursor ?? undefined;
} while (cursor);
```

## Errors

Non-2xx responses throw a typed `PlacesGHError`:

```ts
import { PlacesGHError } from '@placesgh/sdk';

try {
  await placesgh.regions();
} catch (err) {
  if (err instanceof PlacesGHError) console.error(err.status, err.code, err.message);
}
```

Next: **[Data & contributing](data-and-contributing.md)**.
