import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createClient, PlacesGHError } from './index';

type Captured = { url: string; headers: Headers };

// Replaces global fetch with a stub that records the request and returns `body`.
function stubFetch(status: number, body: unknown): Captured {
  const captured: Captured = { url: '', headers: new Headers() };
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    if (input instanceof Request) {
      captured.url = input.url;
      captured.headers = new Headers(input.headers);
    } else {
      captured.url = typeof input === 'string' ? input : input.toString();
      captured.headers = new Headers(init?.headers);
    }
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
  return captured;
}

test('a list method hits the right path with its query and returns the page', async () => {
  const page = { data: [{ id: 'gh_pl_x', name: 'Ecobank' }], next_cursor: null };
  const req = stubFetch(200, page);
  const placesgh = createClient({ baseUrl: 'https://api.example.test' });

  const banks = await placesgh.banks({ region: 'greater-accra' });

  assert.equal(banks.data[0]?.id, 'gh_pl_x');
  assert.ok(req.url.startsWith('https://api.example.test/v1/banks'), req.url);
  assert.match(req.url, /region=greater-accra/);
});

test('apiKey is sent as a Bearer token', async () => {
  const req = stubFetch(200, { data: [], next_cursor: null });
  const placesgh = createClient({ apiKey: 'secret-key' });

  await placesgh.schools();

  assert.equal(req.headers.get('authorization'), 'Bearer secret-key');
});

test('a non-2xx response throws a PlacesGHError carrying status and code', async () => {
  stubFetch(400, { error: { code: 'bad_request', message: 'Unknown region "atlantis"' } });
  const placesgh = createClient();

  await assert.rejects(
    () => placesgh.regions(),
    (err: unknown) =>
      err instanceof PlacesGHError && err.status === 400 && err.code === 'bad_request',
  );
});
