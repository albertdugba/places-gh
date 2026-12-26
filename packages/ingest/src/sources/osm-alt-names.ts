import { type Denomination, isGenericName } from '@placesgh/categories';
import type { OsmPlace, Tags } from './osm-records';

const NAME_TAGS = [
  'alt_name',
  'short_name',
  'official_name',
  'old_name',
  'loc_name',
  'name:en',
  'alt_name:en',
  'name:tw',
  'name:ak',
] as const;

const SAYS_ONLY_THE_KIND =
  /^(the )?(chps|gov|government|clinic|hospital|school|church|mosque|bank|atm)( compound| school| hospital)?$/i;
const IS_A_NOTE = /[:?]|https?/;

const splitNames = (value: string | undefined) => value?.split(';').map((name) => name.trim()) ?? [];

function identifiesPlace(altName: string, denomination: Denomination | undefined): boolean {
  if (altName.length < 2 || IS_A_NOTE.test(altName) || SAYS_ONLY_THE_KIND.test(altName)) return false;

  return !denomination || !isGenericName(altName, denomination);
}

export function osmAltNames(tags: Tags, place: OsmPlace): string[] {
  const denomination = place.attributes.denomination as Denomination | undefined;
  const found = new Map<string, string>();

  for (const altName of NAME_TAGS.flatMap((tag) => splitNames(tags[tag]))) {
    const key = altName.toLowerCase();

    if (identifiesPlace(altName, denomination) && !found.has(key)) found.set(key, altName);
  }

  found.delete(place.name.trim().toLowerCase());

  return [...found.values()];
}
