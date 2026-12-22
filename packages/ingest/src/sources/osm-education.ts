import { defineSource } from '../define-source';
import { classifyEducation } from './classify-education';
import { type OsmPlace, type Tags, toOsmRecords } from './osm-records';
import { overpassGhana, pickTags } from './overpass';

const KEPT_TAGS = ['operator', 'operator:type', 'isced:level', 'religion', 'website', 'grades'] as const;

const QUERY = `
      nwr["amenity"~"^(childcare|kindergarten|school|college|university)$"](area.gh);
    `;

function describeSchool(tags: Tags): OsmPlace | null {
  const name = tags.name?.trim();
  if (!name) return null;

  const category = classifyEducation(tags, name);
  if (!category) return null;

  return { name, category, attributes: pickTags(tags, KEPT_TAGS) };
}

export default defineSource({
  id: 'osm',
  name: 'osm-education',
  description: 'Crèches, schools, TVET, colleges and universities in Ghana from OpenStreetMap',
  license: 'ODbL-1.0',
  baseConfidence: 0.6,
  fetch: async () => toOsmRecords(await overpassGhana(QUERY), describeSchool),
});
