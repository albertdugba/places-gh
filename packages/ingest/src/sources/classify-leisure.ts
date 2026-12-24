// Tags decide the broad kind and the name fixes what they get wrong, such as
// "Elmina Castle" tagged as an attraction or a "Lodge" tagged as a hotel.
import type { Tags } from './osm-records';

const HERITAGE = /\b(castle|fort|fortress|slave (market|route|river)|shrine|mausoleum|monument)\b/i;
const PARK =
  /\b(national park|game reserve|wildlife|sanctuary|forest reserve|resource reserve|nature reserve)\b/i;
const LODGING = /\b(guest\s?house|lodge|motel|hostel|inn|apartments?|suites)\b/i;

// Mapped as "attractions" but not sights: shops, junctions, TV stations…
const NOT_ATTRACTION =
  /\b(electricity|junction|tv|fm|radio|station|office|bank|filling|shop|store|company|ltd)\b/i;

const LODGING_TAGS = new Set(['hotel', 'guest_house', 'motel']);

const HERITAGE_TAGS = new Set([
  'castle',
  'fort',
  'fortress',
  'monument',
  'memorial',
  'archaeological_site',
  'ruins',
]);

const ATTRACTION_TAGS = new Set(['attraction', 'viewpoint', 'zoo', 'theme_park', 'aquarium', 'artwork']);

// Tagged as lodging: the name says whether it is a resort, a hotel or a guest house.
function classifyLodging(tags: Tags, name: string) {
  if (/\bresort\b/i.test(name) || tags.leisure === 'resort') return 'tourism.resort';
  if (/\bhotel\b/i.test(name)) return 'tourism.hotel';

  return tags.tourism === 'hotel' && !LODGING.test(name) ? 'tourism.hotel' : 'tourism.guest_house';
}

export function classifyTourism(tags: Tags, name: string): string | null {
  const tourism = tags.tourism;

  // In Ghana a "hostel" is student housing, not somewhere a visitor books.
  if (tourism === 'hostel' || /\bhostel\b/i.test(name)) return null;
  if (LODGING_TAGS.has(tourism ?? '')) return classifyLodging(tags, name);
  if (tags.leisure === 'resort') return 'tourism.resort';
  if (tourism === 'museum' || tourism === 'gallery' || /\bmuseum\b/i.test(name)) return 'tourism.museum';
  if (HERITAGE_TAGS.has(tags.historic ?? '')) return 'tourism.heritage';
  if (HERITAGE.test(name) && (tourism || tags.historic)) return 'tourism.heritage';
  if (tags.boundary === 'national_park' || tags.leisure === 'nature_reserve') return 'tourism.park';
  if (tags.boundary === 'protected_area') return PARK.test(name) ? 'tourism.park' : null;
  if (tags.natural === 'beach' || (tourism === 'attraction' && /\bbeach\b/i.test(name)))
    return 'tourism.beach';

  if (ATTRACTION_TAGS.has(tourism ?? '') || tags.waterway === 'waterfall') {
    return NOT_ATTRACTION.test(name) ? null : 'tourism.attraction';
  }

  return null;
}

// Vodafone Ghana became Telecel in 2024; AirtelTigo is AT.
const NETWORKS: [string, RegExp][] = [
  ['mtn', /\bmtn\b/i],
  ['telecel', /\b(telecel|vodafone)\b/i],
  ['at', /\b(airtel\s?tigo|airtel|tigo|at ghana)\b/i],
  ['glo', /\bglo(bacom)?\b/i],
];

// Agents and phone sellers, not the networks' own service centres.
const NOT_SERVICE_CENTRE =
  /\b(mobile money|momo|agent|vendor|enterprise|ventures|phones? (shop|store|accessories)|repairs?)\b/i;

export function networkOf(text: string): string | undefined {
  return NETWORKS.find(([, pattern]) => pattern.test(text))?.[0];
}

export function classifyTelecom(tags: Tags, name: string): string | null {
  const network = networkOf(`${name} ${tags.brand ?? ''} ${tags.operator ?? ''}`);
  if (!network || NOT_SERVICE_CENTRE.test(name)) return null;
  if (tags.shop || tags.office) return 'telecom.service_centre';
  return null;
}

export function classifyShopping(tags: Tags, name: string): string | null {
  if (tags.shop === 'mall' || /\b(mall|shopping (centre|center|plaza))\b/i.test(name)) return 'shopping.mall';
  // A filling station's shop ("Baatsona Total") isn't a supermarket.
  if (/\b(total|shell|goil|star oil|filling|fuel)\b/i.test(name) && !tags.amenity) return null;
  if (tags.shop === 'supermarket' || /\bsuper\s?market\b|\bhypermarket\b/i.test(name))
    return 'shopping.supermarket';
  if (tags.amenity === 'marketplace') return 'shopping.market';
  return null;
}
