import { defineSource } from '../define-source';
import { classifyShopping, classifyTelecom, classifyTourism, networkOf } from './classify-leisure';
import { type OsmPlace, type Tags, toOsmRecords } from './osm-records';
import { overpassGhana, pickTags } from './overpass';

const KEPT_TAGS = [
  'stars',
  'rooms',
  'operator',
  'brand',
  'phone',
  'website',
  'opening_hours',
  'heritage',
  'wikidata',
] as const;

// Another importer owns these: a school with a museum, a hospital's pharmacy.
const OWNED_ELSEWHERE =
  /^(school|college|university|kindergarten|hospital|clinic|pharmacy|bank|atm|place_of_worship|police|townhall|courthouse)$/;

const QUERY = `
      nwr["tourism"~"^(hotel|guest_house|motel|museum|gallery|attraction|artwork|viewpoint|zoo|theme_park|aquarium)$"](area.gh);
      nwr["leisure"~"^(resort|nature_reserve)$"](area.gh);
      nwr["boundary"~"^(national_park|protected_area)$"]["name"](area.gh);
      nwr["historic"~"^(castle|fort|fortress|monument|memorial|archaeological_site|ruins)$"]["name"](area.gh);
      nwr["natural"="beach"]["name"](area.gh);
      nwr["waterway"="waterfall"]["name"](area.gh);
      nwr["shop"~"^(mobile_phone|telecommunication)$"](area.gh);
      nwr["office"="telecommunication"](area.gh);
      nwr["shop"]["name"~"MTN|Vodafone|Telecel|AirtelTigo|Airtel|Tigo|Glo",i](area.gh);
      nwr["office"]["name"~"MTN|Vodafone|Telecel|AirtelTigo|Airtel|Tigo|Glo",i](area.gh);
      nwr["amenity"="marketplace"](area.gh);
      nwr["shop"~"^(mall|supermarket)$"](area.gh);
    `;

const classify = (tags: Tags, name: string) =>
  classifyTourism(tags, name) ?? classifyTelecom(tags, name) ?? classifyShopping(tags, name);

function describeLeisure(tags: Tags): OsmPlace | null {
  const name = tags.name?.trim();
  if (!name || OWNED_ELSEWHERE.test(tags.amenity ?? '')) return null;

  const category = classify(tags, name);
  if (!category) return null;

  const attributes = pickTags(tags, KEPT_TAGS);

  if (category === 'telecom.service_centre') {
    attributes.network = networkOf(`${name} ${tags.brand ?? ''} ${tags.operator ?? ''}`);
  }

  return { name, category, attributes };
}

export default defineSource({
  id: 'osm',
  name: 'osm-leisure',
  description:
    'Hotels and tourist sites, network service centres, markets and malls in Ghana from OpenStreetMap',
  license: 'ODbL-1.0',
  baseConfidence: 0.55,
  fetch: async () => toOsmRecords(await overpassGhana(QUERY), describeLeisure),
});
