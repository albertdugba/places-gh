import { defineSource } from '../define-source';
import { type OsmPlace, type Tags, toOsmRecords } from './osm-records';
import { overpassGhana, pickTags } from './overpass';

const KEPT_TAGS = ['brand', 'operator'] as const;

const BASE_CONFIDENCE = 0.6;

const QUERY = `nwr["amenity"="fuel"](area.gh);`;

function nameOf(tags: Tags): string | undefined {
  if (tags.name !== undefined) return tags.name;

  return tags.brand ?? tags.operator;
}

export function describeFuel(tags: Tags): OsmPlace | null {
  if (tags.amenity !== 'fuel') return null;

  const name = nameOf(tags);
  if (!name) return null;

  return { name, category: 'transport.fuel_station', attributes: pickTags(tags, KEPT_TAGS) };
}

export default defineSource({
  id: 'osm',
  name: 'osm-fuel',
  description: 'Fuel and petrol stations in Ghana from OpenStreetMap',
  license: 'ODbL-1.0',
  baseConfidence: BASE_CONFIDENCE,
  fetch: async () => toOsmRecords(await overpassGhana(QUERY), describeFuel),
});
