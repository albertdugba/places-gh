import type { SourceRecord } from '../define-source';
import { coords, ghanaPostGps, type OverpassElement, osmUrl } from './overpass';

export type Tags = Record<string, string>;

export type OsmPlace = {
  name: string;
  category: string;
  attributes: Record<string, unknown>;
};

export type DescribePlace = (tags: Tags) => OsmPlace | null;

function toRecord(element: OverpassElement, describe: DescribePlace): SourceRecord | null {
  const tags = element.tags ?? {};
  const location = coords(element);
  if (!location) return null;

  const place = describe(tags);
  if (!place) return null;

  return {
    sourceId: `${element.type}/${element.id}`,
    name: place.name,
    category: place.category,
    location,
    attributes: place.attributes,
    digitalAddress: ghanaPostGps(tags),
    url: osmUrl(element),
    raw: tags,
  };
}

export function toOsmRecords(elements: OverpassElement[], describe: DescribePlace): SourceRecord[] {
  return elements.map((element) => toRecord(element, describe)).filter((record) => record !== null);
}
