// OSM mixes these freely (a police HQ tagged office=government, a DVLA office
// tagged townhall), so the name decides first. Rules run most specific first.
import { agencyOf } from '@placesgh/categories';
import type { Tags } from './osm-records';
import { firstNameMatch, firstTagMatch, type NameRule, type TagRule } from './rules';

// "Ho Municipal Assembly", not a school's "Assembly Hall".
const ASSEMBLY = /\b(metropolitan|metro|municipal|district) assembly\b/i;

const NAME_RULES: NameRule[] = [
  // A court of law, not a "Motor Court" hotel or a "Food Court".
  {
    category: 'justice.court',
    test: /\b(supreme|appeal|high|circuit|district|magistrates?'?|commercial|juvenile|family|land|labour|law|motor|financial|human rights) courts?\b|\bcourt of appeal\b|\bcourts? (complex|building)\b|\btribunal\b|\bjudicial service\b/i,
  },
  { category: 'government.prison', test: /\b(prisons?|remand|borstal)\b/i },
  { category: 'emergency.ambulance', test: /\bambulance\b/i },
  { category: 'emergency.fire_station', test: /\bfire (service|station|post)\b|\bgnfs\b/i },
  { category: 'emergency.police', test: /\bpolice\b|\bmttd\b|\bcid\b/i },
  { category: 'government.post_office', test: /\bpost office\b|\bghana post\b|\bpostal\b/i },
  { category: 'government.assembly', test: ASSEMBLY },
  { category: 'government.ministry', test: /\bministry\b/i },
];

const TAG_RULES: TagRule[] = [
  ['amenity', ['police'], 'emergency.police'],
  ['amenity', ['fire_station'], 'emergency.fire_station'],
  ['emergency', ['ambulance_station'], 'emergency.ambulance'],
  ['amenity', ['courthouse'], 'justice.court'],
  ['amenity', ['prison'], 'government.prison'],
  ['amenity', ['post_office'], 'government.post_office'],
  ['amenity', ['townhall'], 'government.assembly'],
  ['office', ['government'], 'government.office'],
];

// Mapped with these tags in Ghana, but not state offices or police stations.
const NOT_STATE =
  /\b(ndc|npp|cpp|party|union|association|foundation|ngo|zoomlion|dhl|fedex|ups|aramex|courier)\b/i;

const CHECKPOINT = /\b(check\s?-?point|barrier|police check)\b/i;

const isNotState = (name: string) => NOT_STATE.test(name) && !/\bghana post\b/i.test(name);

const isCheckpoint = (name: string) => CHECKPOINT.test(name) && !/\bstation\b/i.test(name);

// Other office tags are only in the query for state-owned utilities.
function byTag(tags: Tags, name: string): string | null {
  const category = firstTagMatch(TAG_RULES, tags);

  if (category) return category;
  if (tags.government || agencyOf(name)) return 'government.office';

  return null;
}

export function classifyPublic(tags: Tags, name: string): string | null {
  if (isNotState(name) || isCheckpoint(name)) return null;

  const category = firstNameMatch(NAME_RULES, name) ?? byTag(tags, name);

  // In villages amenity=townhall is the community hall, not an assembly office.
  if (category === 'government.assembly' && !ASSEMBLY.test(name)) return null;

  return category;
}
