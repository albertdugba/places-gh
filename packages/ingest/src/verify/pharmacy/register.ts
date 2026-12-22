// The council's robots.txt asks for one request every 10 s, and every answer is
// cached so a rerun only asks for what it hasn't seen.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import type { Licence } from './types';

const API = 'https://manager.pcghana.gov.gh/portal/guest/license-search';
const USER_AGENT = 'PlacesGH licence check (open-source dataset; one request per 10s)';
const DELAY_MS = 10_000;
const BACKOFF_MS = [60_000, 300_000];
const ATTEMPTS = 3;

const CACHE_FILE = resolve(dirname(fileURLToPath(import.meta.url)), '../../../.cache/pcghana.json');

type Cache = Record<string, Licence[] | { error: string }>;

const cache: Cache = existsSync(CACHE_FILE) ? JSON.parse(readFileSync(CACHE_FILE, 'utf8')) : {};
let lastRequestAt = 0;

function saveCache() {
  mkdirSync(dirname(CACHE_FILE), { recursive: true });
  writeFileSync(CACHE_FILE, JSON.stringify(cache));
}

async function waitForTurn() {
  const wait = lastRequestAt + DELAY_MS - Date.now();
  if (wait > 0) await sleep(wait);

  lastRequestAt = Date.now();
}

// Keeping only these fields drops the superintendent pharmacist's name before it is ever stored.
const withoutPersonalData = ({
  name,
  license_number,
  location,
  business_type,
  in_good_standing,
}: Licence) => ({
  name,
  license_number,
  location,
  business_type,
  in_good_standing,
});

async function fetchLicences(query: string): Promise<Licence[]> {
  const url = `${API}?type=facilities&param=${encodeURIComponent(query)}`;
  const response = await fetch(url, { headers: { 'user-agent': USER_AGENT, accept: 'application/json' } });

  if (response.status === 429 || response.status >= 500) throw new Error(`HTTP ${response.status}`);

  const body = (await response.json()) as { data?: Licence[] };

  return (body.data ?? []).map(withoutPersonalData);
}

export async function searchRegister(query: string): Promise<Licence[] | null> {
  const key = query.toUpperCase();
  const cached = cache[key];

  if (Array.isArray(cached)) return cached;

  await waitForTurn();

  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    try {
      const licences = await fetchLicences(query);
      cache[key] = licences;
      saveCache();
      return licences;
    } catch (error) {
      if (attempt === ATTEMPTS - 1) {
        console.warn(`  gave up on "${query}": ${(error as Error).message}`);
        return null;
      }

      await sleep(BACKOFF_MS[attempt]!);
      lastRequestAt = Date.now();
    }
  }

  return null;
}
