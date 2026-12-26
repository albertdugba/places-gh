// Types come from the API's own OpenAPI document (`pnpm generate`), so the
// client can't drift from the server.
import createFetchClient from 'openapi-fetch';
import { PlacesGHError } from './error';
import type { components, paths } from './openapi';

export { PlacesGHError } from './error';
export type { components, paths } from './openapi';

type Schemas = components['schemas'];

export type Place = Schemas['Place'];
export type PlaceDetail = Schemas['PlaceDetail'];
export type PlaceArea = Schemas['PlaceArea'];
export type PlaceList = Schemas['PlaceList'];
export type Region = Schemas['Region'];
export type District = Schemas['District'];
export type Locality = Schemas['Locality'];
export type Where = Schemas['Where'];

export type ClientOptions = { baseUrl?: string; apiKey?: string };

type QueryOf<P extends keyof paths> = paths[P] extends { get: { parameters: { query?: infer Q } } } ? Q : never;

// Every path whose GET answers with a page of places, such as /v1/schools.
type ListPath = {
  [P in keyof paths]: paths[P] extends {
    get: { responses: { 200: { content: { 'application/json': PlaceList } } } };
  }
    ? P
    : never;
}[keyof paths];

type Result<T> = { data?: T; error?: unknown; response: Response };

const DEFAULT_BASE_URL = 'https://api.placesgh.dev';

const authHeaders = (apiKey: string | undefined): Record<string, string> => (apiKey ? { Authorization: `Bearer ${apiKey}` } : {});

function toError(response: Response, body: { error?: { code?: string; message?: string } } | undefined) {
  return new PlacesGHError(response.status, body?.error?.code ?? 'unknown', body?.error?.message ?? response.statusText);
}

async function unwrap<T>(pending: Promise<Result<T>>): Promise<T> {
  const { data, error, response } = await pending;

  if (!response.ok) throw toError(response, error as Parameters<typeof toError>[1]);

  return data as T;
}

export function createClient({ baseUrl = DEFAULT_BASE_URL, apiKey }: ClientOptions = {}) {
  const api = createFetchClient<paths>({ baseUrl, headers: authHeaders(apiKey) });

  const list =
    <P extends ListPath>(path: P) =>
    (query: QueryOf<P> = {} as QueryOf<P>) =>
      unwrap<PlaceList>(api.GET(path as ListPath, { params: { query } } as never));

  return {
    places: {
      list: list('/v1/places'),
      get: (id: string) => unwrap(api.GET('/v1/places/{id}', { params: { path: { id } } })),
    },

    schools: list('/v1/schools'),
    churches: list('/v1/churches'),
    mosques: list('/v1/mosques'),

    banks: list('/v1/banks'),
    atms: list('/v1/atms'),
    forexBureaus: list('/v1/forex-bureaus'),
    mobileMoney: list('/v1/mobile-money'),

    hospitals: list('/v1/hospitals'),
    clinics: list('/v1/clinics'),
    pharmacies: list('/v1/pharmacies'),

    emergency: list('/v1/emergency'),
    government: list('/v1/government'),
    courts: list('/v1/courts'),

    accommodation: list('/v1/accommodation'),
    tourism: list('/v1/tourism'),
    telecom: list('/v1/telecom'),
    markets: list('/v1/markets'),

    workspaces: list('/v1/workspaces'),
    fuelStations: list('/v1/fuel-stations'),
    libraries: list('/v1/libraries'),
    toilets: list('/v1/toilets'),

    where: (lat: number, lng: number) => unwrap(api.GET('/v1/where', { params: { query: { lat, lng } } })),
    regions: () => unwrap(api.GET('/v1/regions')),
    districts: (query: QueryOf<'/v1/districts'> = {}) => unwrap(api.GET('/v1/districts', { params: { query } })),
    localities: (query: QueryOf<'/v1/localities'> = {}) => unwrap(api.GET('/v1/localities', { params: { query } })),
  };
}
