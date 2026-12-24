import { setTimeout as sleep } from 'node:timers/promises';
import type { PlaceImage } from '@placesgh/db';

export type FetchJson = (url: string, init?: RequestInit) => Promise<unknown>;

export type ResolveInput = {
  wikidata?: string | null;
  wikimediaCommons?: string | null;
  imageTag?: string | null;
  lng: number;
  lat: number;
};

export type ResolveDeps = {
  fetchJson: FetchJson;
  mapillaryToken?: string;
};

const USER_AGENT = 'PlacesGH-ingest/0.1 (+https://placesgh.dev)';
const IMAGE_EXT = /\.(jpe?g|png|gif|webp|svg|tiff?)$/i;
const RETRY_STATUSES = new Set([429, 503]);
const MAX_TRIES = 4;

export const defaultFetchJson: FetchJson = async (url, init) => {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, {
      ...init,
      headers: { 'User-Agent': USER_AGENT, ...(init?.headers ?? {}) },
      signal: AbortSignal.timeout(30_000),
    });

    if (RETRY_STATUSES.has(res.status)) {
      if (attempt >= MAX_TRIES) throw new Error(`rate-limited (${res.status})`);
      await sleep(1000 * 2 ** attempt);
      continue;
    }
    if (!res.ok) throw new Error(`${res.status} from ${new URL(url).host}`);

    const text = await res.text();
    if (/too many requests/i.test(text) && !text.trimStart().startsWith('{')) {
      if (attempt >= MAX_TRIES) throw new Error('rate-limited (throttle notice)');
      await sleep(1000 * 2 ** attempt);
      continue;
    }
    return JSON.parse(text);
  }
};

function fileNameOf(value: string): string | null {
  const trimmed = value.trim();
  if (/^category:/i.test(trimmed)) return null;
  const name = trimmed.replace(/^file:/i, '').trim();
  return IMAGE_EXT.test(name) ? name : null;
}

function commonsFilePathUrl(file: string): string {
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=1024`;
}

function stripHtml(html: string | undefined): string | null {
  if (!html) return null;
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text || null;
}

type CommonsPage = {
  imageinfo?: { extmetadata?: Record<string, { value?: string }> }[];
};

async function commonsImage(file: string, deps: ResolveDeps): Promise<PlaceImage | null> {
  const api = new URL('https://commons.wikimedia.org/w/api.php');
  api.search = new URLSearchParams({
    action: 'query',
    format: 'json',
    prop: 'imageinfo',
    iiprop: 'extmetadata',
    titles: `File:${file}`,
  }).toString();

  let data: unknown;
  try {
    data = await deps.fetchJson(api.toString());
  } catch {
    return null;
  }

  const pages = (data as { query?: { pages?: Record<string, CommonsPage> } }).query?.pages ?? {};
  const page = Object.values(pages)[0];
  const meta = page?.imageinfo?.[0]?.extmetadata ?? {};

  const license = stripHtml(meta.LicenseShortName?.value) ?? stripHtml(meta.License?.value);
  if (!license) return null;

  const author = stripHtml(meta.Artist?.value);
  const attribution = author ? `${author} / Wikimedia Commons` : 'Wikimedia Commons';

  return { url: commonsFilePathUrl(file), source: 'wikimedia', license, attribution, ref: `File:${file}` };
}

type WikidataClaims = {
  claims?: { P18?: { mainsnak?: { datavalue?: { value?: string } } }[] };
};

async function wikidataImage(qid: string, deps: ResolveDeps): Promise<PlaceImage | null> {
  if (!/^Q\d+$/.test(qid.trim())) return null;
  const api = new URL('https://www.wikidata.org/w/api.php');
  api.search = new URLSearchParams({
    action: 'wbgetclaims',
    format: 'json',
    property: 'P18',
    entity: qid.trim(),
  }).toString();

  let data: unknown;
  try {
    data = await deps.fetchJson(api.toString());
  } catch {
    return null;
  }

  const file = (data as WikidataClaims).claims?.P18?.[0]?.mainsnak?.datavalue?.value;
  if (!file) return null;
  const image = await commonsImage(file, deps);
  return image ? { ...image, source: 'wikidata', ref: qid.trim() } : null;
}

type MapillaryReply = { data?: { id?: string; thumb_1024_url?: string }[] };

async function mapillaryImage(lng: number, lat: number, deps: ResolveDeps): Promise<PlaceImage | null> {
  if (!deps.mapillaryToken) return null;
  const d = 0.0007;
  const api = new URL('https://graph.mapillary.com/images');
  api.search = new URLSearchParams({
    fields: 'id,thumb_1024_url',
    bbox: `${lng - d},${lat - d},${lng + d},${lat + d}`,
    limit: '1',
  }).toString();

  let data: unknown;
  try {
    data = await deps.fetchJson(api.toString(), {
      headers: { Authorization: `OAuth ${deps.mapillaryToken}` },
    });
  } catch {
    return null;
  }

  const hit = (data as MapillaryReply).data?.[0];
  if (!hit?.thumb_1024_url) return null;
  return {
    url: hit.thumb_1024_url,
    source: 'mapillary',
    license: 'CC-BY-SA-4.0',
    attribution: 'Mapillary',
    ref: hit.id,
  };
}

function osmImage(imageTag: string): PlaceImage | null {
  const url = imageTag.trim();
  if (!/^https?:\/\//i.test(url)) return null;
  if (/google\.|ggpht\.|streetview|yandex\.|apple\.com\/maps/i.test(url)) return null;
  return { url, source: 'osm', license: null, attribution: 'OpenStreetMap contributors' };
}

export async function resolveImage(input: ResolveInput, deps: ResolveDeps): Promise<PlaceImage | null> {
  if (input.wikimediaCommons) {
    const file = fileNameOf(input.wikimediaCommons);
    if (file) {
      const image = await commonsImage(file, deps);
      if (image) return image;
    }
  }

  if (input.wikidata) {
    const image = await wikidataImage(input.wikidata, deps);
    if (image) return image;
  }

  if (input.imageTag) {
    const image = osmImage(input.imageTag);
    if (image) return image;
  }

  return mapillaryImage(input.lng, input.lat, deps);
}
