import { agencyOf, courtLevel } from '@placesgh/categories';
import { defineSource, type SourceRecord } from '../define-source';
import { metresBetween } from '../geo';
import { classifyPublic } from './classify-public';
import { type OsmPlace, type Tags, toOsmRecords } from './osm-records';
import { overpassGhana, pickTags } from './overpass';

// Another importer owns these; taking them too would make the two swap the category every run.
const OWNED_ELSEWHERE =
  /^(school|college|university|kindergarten|childcare|hospital|clinic|doctors|pharmacy|dentist|bank|atm|bureau_de_change|place_of_worship)$/;

const KEPT_TAGS = ['operator', 'phone', 'opening_hours', 'website'] as const;

const QUERY = `
      nwr["amenity"~"^(police|fire_station|courthouse|townhall|post_office|prison)$"](area.gh);
      nwr["emergency"="ambulance_station"](area.gh);
      nwr["office"="government"](area.gh);
      nwr["government"](area.gh);
      nwr["office"]["name"~"ECG|Electricity Company|Ghana Water|GWCL",i](area.gh);
      nwr["name"~"elect(o)?ral commiss?ion",i][!"highway"](area.gh);
      nwr["name"~"(district|circuit|high|magistrates?|law) courts?",i][!"highway"](area.gh);
    `;

function addDetails(attributes: Record<string, unknown>, tags: Tags, name: string, category: string) {
  if (category === 'justice.court') attributes.court_level = courtLevel(name);

  if (category === 'government.office') {
    const agency = agencyOf(`${name} ${tags.operator ?? ''}`);
    if (agency) attributes.agency = agency;
  }
}

// Mappers often tag a courthouse without knowing which court sits there.
const UNNAMED_COURT = 'Courthouse';

const nameOf = (tags: Tags) =>
  tags.name?.trim() || (tags.amenity === 'courthouse' ? UNNAMED_COURT : undefined);

// An unnamed courthouse beside another court is usually that court's building.
const SAME_COURT_WITHIN_M = 100;

function describePublicPlace(tags: Tags): OsmPlace | null {
  const name = nameOf(tags);
  if (!name || OWNED_ELSEWHERE.test(tags.amenity ?? '')) return null;

  const category = classifyPublic(tags, name);
  if (!category) return null;

  const attributes = pickTags(tags, KEPT_TAGS);
  addDetails(attributes, tags, name, category);

  return { name, category, attributes };
}

export function withoutDuplicateCourts(records: SourceRecord[]): SourceRecord[] {
  const courts = records.filter((record) => record.category === 'justice.court');

  const isDuplicate = (record: SourceRecord) =>
    record.name === UNNAMED_COURT &&
    courts.some(
      (court) =>
        court !== record &&
        (court.name !== UNNAMED_COURT || court.sourceId < record.sourceId) &&
        metresBetween(court.location, record.location) <= SAME_COURT_WITHIN_M,
    );

  return records.filter((record) => !isDuplicate(record));
}

export default defineSource({
  id: 'osm',
  name: 'osm-public',
  description:
    'Police, fire and ambulance stations, government offices and courts in Ghana from OpenStreetMap',
  license: 'ODbL-1.0',
  baseConfidence: 0.55,
  fetch: async () => withoutDuplicateCourts(toOsmRecords(await overpassGhana(QUERY), describePublicPlace)),
});
