import { distinctParts } from '../format';
import type { Area, Place } from './types';

let names: Record<string, string> = {};

// Display names from the page, so the list says "ICGC" and "CHPS compound", not raw keys.
export function setNames(value: Record<string, string>) {
  names = value;
}

export const escapeHtml = (value: unknown) =>
  String(value ?? '').replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

export const prettyName = (key: string) => names[key] ?? key.replace(/^.*\./, '').replaceAll('_', ' ');

export const agencyName = (agency: unknown) => names[`agency:${agency}`] ?? '';

export { formatDistance } from '../format';

// "Osu · Accra · Accra Metropolitan", most specific first.
export const areaLine = (area: Area) =>
  distinctParts([
    area.neighbourhood?.name,
    area.locality?.name,
    area.district?.name?.replace(/ District$/, ''),
  ]).join(' · ');

// What the place is, in at most two parts: "Presbyterian · Church".
export function detailLine(place: Place) {
  const { denomination, agency, operator, brand } = place.attributes;

  return [
    denomination ? prettyName(String(denomination)) : '',
    agency ? agencyName(agency) : '',
    operator ?? brand ?? '',
    prettyName(place.category),
  ]
    .filter(Boolean)
    .slice(0, 2)
    .join(' · ');
}
