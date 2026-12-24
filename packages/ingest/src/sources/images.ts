// Resolves a single representative photo for a place from OPEN-LICENSED sources
// only: Wikimedia Commons (from the `wikimedia_commons` tag), Wikidata P18 (from
// the `wikidata` tag), a direct `image` URL tag, and Mapillary (CC-BY-SA) near
// the place. It never touches Google, Street View, Yandex or Apple. The HTTP
// client is injected so the logic is testable without the network.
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

// Wikimedia's API policy asks for a descriptive agent with a contact; the
// project URL is the contact (never a personal address).
const USER_AGENT = 'PlacesGH-ingest/0.1 (+https://placesgh.dev)';
const IMAGE_EXT = /\.(jpe?g|png|gif|webp|svg|tiff?)$/i;
const RETRY_STATUSES = new Set([429, 503]);
const MAX_TRIES = 4;

// Resolves JSON, but treats a rate-limit as a reason to wait and retry — never
// as a silent "nothing found". Wikimedia sometimes answers 200 with a plain
// text throttle notice, so that is caught too.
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

// "File:Foo bar.jpg", "Foo bar.jpg" -> "Foo bar.jpg"; a Category: value is not a
// file, so it is left for another source to handle.
function fileNameOf(value: string): string | null {
  const trimmed = value.trim();
  if (/^category:/i.test(trimmed)) return null;
  const name = trimmed.replace(/^file:/i, '').trim();
  return IMAGE_EXT.test(name) ? name : null;
}

function commonsFilePathUrl(file: string): string {
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=1024`;
}

// Commons stores free-text HTML in extmetadata; keep the plain text.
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

// Reads licence + author for a Commons file; returns null if it is not openly
// licensed enough to publish a reference to.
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
  // A Commons file with no licence metadata is skipped rather than guessed.
  if (!license) return null;

  const author = stripHtml(meta.Artist?.value);
  const attribution = author ? `${author} / Wikimedia Commons` : 'Wikimedia Commons';

  return { url: commonsFilePathUrl(file), source: 'wikimedia', license, attribution, ref: `File:${file}` };
}

type WikidataClaims = {
  claims?: { P18?: { mainsnak?: { datavalue?: { value?: string } } }[] };
};

// Wikidata P18 ("image") points at a Commons file.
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

// Nearest Mapillary image to the point; all Mapillary imagery is CC-BY-SA 4.0.
async function mapillaryImage(lng: number, lat: number, deps: ResolveDeps): Promise<PlaceImage | null> {
  if (!deps.mapillaryToken) return null;
  const d = 0.0007; // ~75 m box around the place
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

// A direct `image` tag URL from OSM. Licence is unknown, so it is recorded as
// null and the source marks where it came from.
function osmImage(imageTag: string): PlaceImage | null {
  const url = imageTag.trim();
  if (!/^https?:\/\//i.test(url)) return null;
  // Never take a Google/Street View/Yandex/Apple link, even from an OSM tag.
  if (/google\.|ggpht\.|streetview|yandex\.|apple\.com\/maps/i.test(url)) return null;
  return { url, source: 'osm', license: null, attribution: 'OpenStreetMap contributors' };
}

// Tries the open sources in order of licence certainty: a named Commons file,
// then Wikidata P18, then a direct OSM image URL, then Mapillary nearby.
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
