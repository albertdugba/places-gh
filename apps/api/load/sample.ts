import { pick, type Random } from './random';

type SampledPlace = { id: string; name: string; alt_names: string[]; location: { lat: number; lng: number } };
type Page = { data: SampledPlace[] };

export type Sample = { ids: string[]; names: string[]; altNames: string[]; points: { lat: number; lng: number }[] };

const PAGES = 40;
const PAGE_SIZE = 100;
const ID_ALPHABET = '0123456789abcdefghjkmnpqrstvwxyz';
const FIRST_WORD = /^[\p{L}\p{N}'-]{3,}/u;

const randomCursor = (random: Random) =>
  Buffer.from(`gh_pl_${Array.from({ length: 12 }, () => pick([...ID_ALPHABET], random)).join('')}`).toString('base64url');

async function fetchPage(base: string, client: number, random: Random): Promise<SampledPlace[]> {
  const response = await fetch(`${base}/v1/places?limit=${PAGE_SIZE}&cursor=${randomCursor(random)}`, {
    headers: { 'X-Forwarded-For': `10.255.0.${client}` },
  });
  if (!response.ok) throw new Error(`Sampling failed with ${response.status}: ${await response.text()}`);

  return ((await response.json()) as Page).data;
}

export async function samplePlaces(base: string, random: Random): Promise<Sample> {
  const places: SampledPlace[] = [];
  for (let page = 1; page <= PAGES; page++) places.push(...(await fetchPage(base, page, random)));

  return {
    ids: places.map((place) => place.id),
    names: places.flatMap((place) => place.name.match(FIRST_WORD) ?? []),
    altNames: places.flatMap((place) => place.alt_names),
    points: places.map((place) => place.location),
  };
}
