import { defineSource } from '../define-source';
import { type OsmPlace, type Tags, toOsmRecords } from './osm-records';
import { overpassGhana, pickTags } from './overpass';

const BASE_CONFIDENCE = 0.6;

const CATEGORY_BY_AMENITY: Record<string, string> = {
  library: 'civic.library',
  toilets: 'civic.toilet',
};

const GENERIC_NAME: Record<string, string> = {
  'civic.library': 'Library',
  'civic.toilet': 'Public toilet',
};

const LIBRARY_TAGS = [
  'operator',
  'operator:type',
  'access',
  'internet_access',
  'internet_access:fee',
  'air_conditioning',
  'toilets',
  'changing_table',
  'level',
  'books',
  'fee',
  'description',
] as const;

const TOILET_TAGS = [
  'fee',
  'charge',
  'access',
  'toilets:disposal',
  'toilets:position',
  'toilets:handwashing',
  'changing_table',
  'drinking_water',
  'unisex',
  'male',
  'female',
  'operator',
  'description',
] as const;

const QUERY = `
      nwr["amenity"~"^(library|toilets)$"](area.gh);
      nwr["building"="toilets"](area.gh);
    `;

const CLOSED_TO_PUBLIC = new Set(['private', 'no', 'students', 'permit']);

const INSTITUTION_NAME = /\b(school|jhs|shs|household)\b/i;

function isPublicToilet(tags: Tags): boolean {
  if (CLOSED_TO_PUBLIC.has(tags.access ?? '')) return false;

  return tags.access === 'yes' || !INSTITUTION_NAME.test(`${tags.name ?? ''} ${tags.operator ?? ''}`);
}

function nameOf(tags: Tags, category: string): string {
  return tags.name?.trim() || tags.operator?.trim() || GENERIC_NAME[category]!;
}

function civicCategory(tags: Tags): string | undefined {
  return CATEGORY_BY_AMENITY[tags.amenity ?? ''] ?? (tags.building === 'toilets' ? 'civic.toilet' : undefined);
}

export function describeCivic(tags: Tags): OsmPlace | null {
  const category = civicCategory(tags);
  if (!category) return null;
  if (category === 'civic.toilet' && !isPublicToilet(tags)) return null;

  const kept = category === 'civic.toilet' ? TOILET_TAGS : LIBRARY_TAGS;

  return { name: nameOf(tags, category), category, attributes: pickTags(tags, kept) };
}

export default defineSource({
  id: 'osm',
  name: 'osm-civic',
  description: 'Public libraries and toilets in Ghana from OpenStreetMap',
  license: 'ODbL-1.0',
  baseConfidence: BASE_CONFIDENCE,
  fetch: async () => toOsmRecords(await overpassGhana(QUERY), describeCivic),
});
