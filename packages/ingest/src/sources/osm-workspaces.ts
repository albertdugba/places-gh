import { defineSource } from '../define-source';
import { type OsmPlace, type Tags, toOsmRecords } from './osm-records';
import { overpassGhana, pickTags } from './overpass';

const KEPT_TAGS = ['operator', 'brand', 'internet_access', 'capacity'] as const;

const MIN_NAME_LENGTH = 2;

const BASE_CONFIDENCE = 0.5;

// Two workspaces of the same kind this close are far more often one place
// tagged twice than two neighbours, so hold the second back for review.
const HOLD_BACK_WITHIN_M = 60;

const QUERY = `
      nwr["office"="coworking"]["name"](area.gh);
      nwr["amenity"="coworking_space"]["name"](area.gh);
      nwr["leisure"="hackerspace"]["name"](area.gh);
      nwr["amenity"="makerspace"]["name"](area.gh);
      nwr["amenity"~"^(events_venue|conference_centre|exhibition_centre)$"]["name"](area.gh);
    `;

// Innovation hubs have no single OSM tag, so a coworking-tagged place is read as
// a hub when its name carries one of these words (MEST, Impact Hub, Kumasi Hive,
// a tech lab…). Plain substrings, matched case-insensitively.
const HUB_WORDS = ['hub', 'innovation', 'incubat', 'accelerat', 'makerspace', 'hackerspace', 'hive', 'fab lab', 'tech lab'];

const EVENT_AMENITIES = ['events_venue', 'conference_centre', 'exhibition_centre'];

const COWORKING_TAGGED = (tags: Tags) => tags.office === 'coworking' || tags.amenity === 'coworking_space';

const readsAsHub = (name: string) => {
  const lower = name.toLowerCase();

  return HUB_WORDS.some((word) => lower.includes(word));
};

function classify(tags: Tags, name: string): string | null {
  if (EVENT_AMENITIES.includes(tags.amenity ?? '')) return 'business.event_space';
  if (tags.leisure === 'hackerspace' || tags.amenity === 'makerspace') return 'business.hub';
  if (COWORKING_TAGGED(tags)) return readsAsHub(name) ? 'business.hub' : 'business.coworking';

  return null;
}

export function describeWorkspace(tags: Tags): OsmPlace | null {
  const name = tags.name?.trim();
  if (!name || name.length < MIN_NAME_LENGTH) return null;

  const category = classify(tags, name);
  if (!category) return null;

  return { name, category, attributes: pickTags(tags, KEPT_TAGS) };
}

export default defineSource({
  id: 'osm',
  name: 'osm-workspaces',
  description: 'Coworking spaces, innovation hubs and event spaces in Ghana from OpenStreetMap',
  license: 'ODbL-1.0',
  baseConfidence: BASE_CONFIDENCE,
  holdBackWithin: HOLD_BACK_WITHIN_M,
  fetch: async () => toOsmRecords(await overpassGhana(QUERY), describeWorkspace),
});
