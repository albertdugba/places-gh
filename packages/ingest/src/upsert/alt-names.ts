export type NamedPlace = { name: string; altNames: string[] };

export function missingAltNames(place: NamedPlace, names: string[] = []): string[] {
  const known = new Set([place.name, ...place.altNames].map((name) => name.toLowerCase()));

  return names.filter((name) => !known.has(name.toLowerCase()));
}

export const withAltNames = (place: NamedPlace, names: string[] = []): string[] => [
  ...place.altNames,
  ...missingAltNames(place, names),
];
