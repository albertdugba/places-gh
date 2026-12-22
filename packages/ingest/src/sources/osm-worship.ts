import { inferDenomination } from '@placesgh/categories';
import { defineSource } from '../define-source';
import { type OsmPlace, type Tags, toOsmRecords } from './osm-records';
import { overpassGhana, pickTags } from './overpass';
import { lookup } from './rules';

const KEPT_TAGS = ['religion', 'operator', 'service_times', 'website'] as const;
const VAGUE_DENOMINATIONS = new Set(['muslim', 'islam', 'christian', 'other']);
const QUERY = `nwr["amenity"="place_of_worship"](area.gh);`;

const CATEGORY_BY_RELIGION: Record<string, string> = {
  christian: 'religion.church',
  muslim: 'religion.mosque',
};

const categoryOf = (religion: string | undefined) =>
  lookup(CATEGORY_BY_RELIGION, religion) ?? 'religion.other';

// denomination is a standard key from @placesgh/categories; an OSM tag we
// don't recognise is kept as denomination_osm.
function worshipAttributes(name: string, tags: Tags) {
  const attributes = pickTags(tags, KEPT_TAGS);
  const inferred = inferDenomination(name, tags.denomination);

  if (inferred) {
    attributes.denomination = inferred.denomination;
    attributes.denomination_from = inferred.from;
  } else if (tags.denomination && !VAGUE_DENOMINATIONS.has(tags.denomination)) {
    attributes.denomination_osm = tags.denomination;
  }

  return attributes;
}

function describeWorship(tags: Tags): OsmPlace | null {
  const name = tags.name?.trim();
  if (!name) return null;

  return { name, category: categoryOf(tags.religion), attributes: worshipAttributes(name, tags) };
}

export default defineSource({
  id: 'osm',
  name: 'osm-worship',
  description: 'Churches, mosques and other places of worship in Ghana from OpenStreetMap',
  license: 'ODbL-1.0',
  baseConfidence: 0.55,
  fetch: async () => toOsmRecords(await overpassGhana(QUERY), describeWorship),
});
