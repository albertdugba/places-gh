// Saves real API responses for the landing page's API console, so the site
// builds without a running API. Start the API first, then:
// pnpm --filter @placesgh/web examples
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { distinctParts } from '../src/lib/format';

type Example = { id: string; label: string; method: string; path: string; params: Record<string, string> };

type Json = Record<string, unknown>;

const API = process.env.EXAMPLES_API_URL ?? 'http://localhost:3000';

const OUTPUT = join(import.meta.dirname, '../src/data/examples.json');

// Every example has `near`, chosen so the answer is a well-known place.
const EXAMPLES: Example[] = [
  {
    id: 'schools',
    label: 'Schools',
    method: 'schools',
    path: '/v1/schools',
    params: { level: 'shs', near: '6.6885,-1.6244' },
  },
  {
    id: 'churches',
    label: 'Churches',
    method: 'churches',
    path: '/v1/churches',
    params: { q: 'icgc', near: '5.5560,-0.1795' },
  },
  { id: 'banks', label: 'Banks', method: 'banks', path: '/v1/banks', params: { near: '4.8975,-1.7553' } },
  {
    id: 'hospitals',
    label: 'Hospitals',
    method: 'hospitals',
    path: '/v1/hospitals',
    params: { near: '6.6920,-1.6230' },
  },
  {
    id: 'police',
    label: 'Police',
    method: 'emergency',
    path: '/v1/emergency',
    params: { type: 'police', near: '5.6037,-0.1870' },
  },
  {
    id: 'heritage',
    label: 'Heritage',
    method: 'tourism',
    path: '/v1/tourism',
    params: { type: 'heritage', near: '5.0847,-1.3509' },
  },
];

const isEmpty = (value: unknown) =>
  value === null ||
  value === undefined ||
  (Array.isArray(value) && !value.length) ||
  (typeof value === 'object' && !Array.isArray(value) && !Object.keys(value).length);

// Drops nulls, empty arrays and empty objects, as the console says it does.
function trim(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(trim);
  if (!value || typeof value !== 'object') return value;

  const trimmed: Json = {};

  for (const [key, child] of Object.entries(value)) {
    const result = trim(child);
    if (!isEmpty(result)) trimmed[key] = result;
  }

  return trimmed;
}

async function get(path: string) {
  const response = await fetch(`${API}${path}`);

  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);

  return response.json() as Promise<Json>;
}

const queryOf = (example: Example) =>
  `${example.path}?${new URLSearchParams({ ...example.params, limit: '1' }).toString().replaceAll('%2C', ',')}`;

async function firstResult(query: string) {
  const page = await get(query);
  const first = (page.data as Json[])[0];

  if (!first) throw new Error(`${query}: no results`);

  return { page, first };
}

// Names the query point from our own boundaries, e.g. "Osu, Christiansborg".
async function describePoint(near: string) {
  const [lat, lng] = near.split(',');
  const at = (await get(`/v1/where?lat=${lat}&lng=${lng}`)) as Record<string, { name: string } | null>;

  return distinctParts([at.neighbourhood?.name, at.locality?.name]).join(', ');
}

async function sourcesOf(placeId: unknown) {
  const place = await get(`/v1/places/${placeId}`);

  return (place.sources as Json[]).map(({ source, source_id, license, url }) => ({
    source,
    source_id,
    license,
    url,
  }));
}

async function buildExample(example: Example) {
  const query = queryOf(example);
  const { page, first } = await firstResult(query);
  const sources = await sourcesOf(first.id);
  const where = await describePoint(example.params.near!);

  console.log(`${example.label}: ${first.display_name ?? first.name}`);

  return {
    ...example,
    where,
    query,
    response: trim({ data: [first], next_cursor: page.next_cursor }),
    sources,
  };
}

const examples = [];

for (const example of EXAMPLES) {
  examples.push(await buildExample(example));
}

writeFileSync(OUTPUT, `${JSON.stringify(examples, null, 2)}\n`);
