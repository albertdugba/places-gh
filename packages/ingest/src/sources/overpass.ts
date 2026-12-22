import { setTimeout as sleep } from 'node:timers/promises';

const DEFAULT_OVERPASS_URLS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

const OVERPASS_URLS = (process.env.OVERPASS_URLS ?? DEFAULT_OVERPASS_URLS.join(','))
  .split(',')
  .map((url) => url.trim())
  .filter(Boolean);

// Mirrors can fall months behind, so an import never quietly uses old data.
const MAX_AGE_HOURS = Number(process.env.OVERPASS_MAX_AGE_HOURS ?? 72);

const RETRYABLE_STATUSES = new Set([429, 502, 503, 504]);
const ROUNDS = 3;
const REQUEST_TIMEOUT_MS = 15 * 60_000;
const USER_AGENT = 'PlacesGH-ingest/0.1 (open-source places dataset)';

export type OverpassElement = {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
  members?: {
    type: 'node' | 'way' | 'relation';
    ref: number;
    role: string;
    geometry?: { lat: number; lon: number }[];
  }[];
};

type OverpassReply = {
  elements: OverpassElement[];
  osm3s?: { timestamp_osm_base?: string };
};

type Attempt = { elements: OverpassElement[] } | { retry: string };

const buildQuery = (selectors: string, output: string) => `[out:json][timeout:600];
area["ISO3166-1"="GH"][admin_level=2]->.gh;
(${selectors});
${output}`;

function snapshotAgeHours(snapshot: string | undefined): number {
  return snapshot ? (Date.now() - Date.parse(snapshot)) / 3_600_000 : Number.POSITIVE_INFINITY;
}

// A busy server can answer 200 with an XML error page instead of JSON.
function parseReply(body: string): OverpassReply | { busyReason: string } {
  try {
    return JSON.parse(body);
  } catch {
    return { busyReason: body.match(/runtime error:[^<]*/)?.[0]?.slice(0, 160) ?? 'non-JSON reply' };
  }
}

async function readSuccessfulReply(host: string, response: Response): Promise<Attempt> {
  const reply = parseReply(await response.text());

  if ('busyReason' in reply) return { retry: `${host} busy (${reply.busyReason})` };

  const snapshot = reply.osm3s?.timestamp_osm_base;

  if (snapshotAgeHours(snapshot) > MAX_AGE_HOURS) {
    return { retry: `${host} serves stale data (snapshot ${snapshot ?? 'unknown'})` };
  }

  console.log(`  OSM data from ${host}, snapshot ${snapshot}`);
  return { elements: reply.elements };
}

function post(url: string, query: string): Promise<Response> {
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': USER_AGENT },
    body: new URLSearchParams({ data: query }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
}

async function tryServer(url: string, query: string): Promise<Attempt> {
  const host = new URL(url).host;
  let response: Response;

  try {
    response = await post(url, query);
  } catch (error) {
    return { retry: `${host} unreachable (${(error as Error).message})` };
  }

  if (response.ok) return readSuccessfulReply(host, response);

  if (!RETRYABLE_STATUSES.has(response.status)) {
    throw new Error(
      `Overpass (${host}) returned ${response.status}: ${(await response.text()).slice(0, 500)}`,
    );
  }

  return { retry: `${host} busy (${response.status})` };
}

async function waitBeforeNextRound(round: number) {
  const seconds = 15 * 2 ** round;

  console.warn(`  all Overpass servers busy, retrying in ${seconds}s (round ${round}/${ROUNDS})`);
  await sleep(seconds * 1000);
}

// Runs Overpass statements that use the `.gh` area, trying each public server in turn.
export async function overpassGhana(
  selectors: string,
  output = 'out center tags;',
): Promise<OverpassElement[]> {
  const query = buildQuery(selectors, output);

  for (let round = 1; round <= ROUNDS; round++) {
    for (const url of OVERPASS_URLS) {
      const attempt = await tryServer(url, query);

      if ('elements' in attempt) return attempt.elements;

      console.warn(`  ${attempt.retry}, trying next server`);
    }

    if (round < ROUNDS) await waitBeforeNextRound(round);
  }

  throw new Error(`All Overpass servers were busy (${OVERPASS_URLS.join(', ')}). Try again later.`);
}

export const coords = (element: OverpassElement) => {
  const lat = element.lat ?? element.center?.lat;
  const lng = element.lon ?? element.center?.lon;

  return lat === undefined || lng === undefined ? null : { lat, lng };
};

export const osmUrl = (element: OverpassElement) =>
  `https://www.openstreetmap.org/${element.type}/${element.id}`;

// Kept for every place, as pointers to a photo of it.
const PHOTO_TAGS = ['wikidata', 'wikimedia_commons'] as const;

export function pickTags(tags: Record<string, string>, keys: readonly string[]) {
  const picked: Record<string, unknown> = {};

  for (const key of [...keys, ...PHOTO_TAGS]) {
    if (tags[key]) picked[key] = tags[key];
  }

  return picked;
}

// e.g. GA-183-8164: district code, 3 to 5 digit area, 4 digit unique code.
const GHANA_POST_GPS = /^([A-Z][A-Z0-9])-?(\d{3,5})-?(\d{4})$/;

export function ghanaPostGps(tags: Record<string, string>): string | undefined {
  const value = tags['addr:ghanapostgps']?.toUpperCase().replace(/\s+/g, '');
  const match = value?.match(GHANA_POST_GPS);

  return match ? `${match[1]}-${match[2]}-${match[3]}` : undefined;
}
