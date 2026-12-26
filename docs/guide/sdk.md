# TypeScript SDK

[`@placesgh/sdk`](https://www.npmjs.com/package/@placesgh/sdk) is a fully typed client. Its types are generated from the API's own OpenAPI document, so requests and responses can't drift from the server. It runs in Node, browsers and edge runtimes.

```bash
npm install @placesgh/sdk
```

## Quickstart

```ts
import { createClient } from '@placesgh/sdk';

const placesgh = createClient(); // a key is optional

const banks = await placesgh.banks({ near: '5.5576,-0.1744', radius: 3000 });
for (const bank of banks.data) {
  console.log(bank.name, bank.attributes.phone);
}

const place = await placesgh.places.get('gh_pl_wa2hqstwr429');
const area = await placesgh.where(5.6505, -0.1862);
```

## Configuration

Both options are optional. For higher limits, [get a free key](https://placesgh.dev/keys) and pass it as `apiKey`; it is sent as `Authorization: Bearer …`. Use `baseUrl` to point at your own deployment.

```ts
const placesgh = createClient({
  apiKey: process.env.PLACESGH_API_KEY,
  baseUrl: 'https://api.placesgh.dev', // default
});
```

## Methods

- `places.list(query)`, `places.get(id)`
- `schools`, `churches`, `mosques`
- `banks`, `atms`, `forexBureaus`, `mobileMoney`
- `hospitals`, `clinics`, `pharmacies`
- `emergency`, `government`, `courts`
- `accommodation`, `tourism`, `telecom`, `markets`
- `workspaces`, `fuelStations`, `libraries`, `toilets`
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
