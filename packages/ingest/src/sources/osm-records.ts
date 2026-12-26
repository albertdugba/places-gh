import type { SourceRecord } from '../define-source';
import { osmAltNames } from './osm-alt-names';
import { coords, ghanaPostGps, type OverpassElement, osmUrl } from './overpass';

export type Tags = Record<string, string>;

export type OsmPlace = {
  name: string;
  category: string;
  attributes: Record<string, unknown>;
};

export type DescribePlace = (tags: Tags) => OsmPlace | null;

// OSM joins multiple values with ";" (e.g. two phone numbers in one tag).
function splitValues(value: string | undefined): string[] | undefined {
  const parts = value
    ?.split(';')
    .map((part) => part.trim())
    .filter(Boolean);

  return parts?.length ? parts : undefined;
}

// Street, contact and accessibility details any OSM place can carry, under either the
// plain key or a `contact:` prefix. Phone and email can be lists, so they're
// arrays; website stays a single URL.
export function commonAttributes(tags: Tags): Record<string, unknown> {
  const common: Record<string, unknown> = {};
  const phone = splitValues(tags.phone ?? tags['contact:phone']);
  const email = splitValues(tags.email ?? tags['contact:email']);
  const website = splitValues(tags.website ?? tags['contact:website']);

  const street = tags['addr:street']?.trim();
  const houseNumber = tags['addr:housenumber']?.trim();

  if (street) common.street = street;
  if (street && houseNumber) common.house_number = houseNumber;
  if (phone) common.phone = phone;
  if (email) common.email = email;
  if (website) common.website = website[0];
  if (tags.opening_hours) common.opening_hours = tags.opening_hours;
  if (tags.wheelchair) common.wheelchair = tags.wheelchair;

  return common;
}

function toRecord(element: OverpassElement, describe: DescribePlace): SourceRecord | null {
  const tags = element.tags ?? {};
  const location = coords(element);
  if (!location) return null;

  const place = describe(tags);
  if (!place) return null;

  return {
    sourceId: `${element.type}/${element.id}`,
    name: place.name,
    altNames: osmAltNames(tags, place),
    category: place.category,
    location,
    attributes: { ...place.attributes, ...commonAttributes(tags) },
    digitalAddress: ghanaPostGps(tags),
    url: osmUrl(element),
    raw: tags,
  };
}

export function toOsmRecords(elements: OverpassElement[], describe: DescribePlace): SourceRecord[] {
  return elements.map((element) => toRecord(element, describe)).filter((record) => record !== null);
}
