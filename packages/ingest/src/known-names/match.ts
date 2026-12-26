export type KnownName = {
  kind: 'shs' | 'tertiary' | 'hospital';
  names: string[];
  altNames: string[];
  wikidata: string[];
  region?: string;
};

export type NameablePlace = { name: string; category: string; region: string | null };

const CATEGORIES: Record<KnownName['kind'], RegExp> = {
  shs: /^education\.school\.shs$/,
  tertiary: /^education\.(university|college|tvet)/,
  hospital: /^health\.hospital$/,
};

const nameKey = (name: string) =>
  name
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f'’`.]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

function isKnownAs(known: KnownName, place: NameablePlace): boolean {
  return CATEGORIES[known.kind].test(place.category) && (!known.region || known.region === place.region);
}

export function createNameLookup(knownNames: KnownName[]) {
  const byName = Map.groupBy(
    knownNames.flatMap((known) => known.names.map((name) => ({ key: nameKey(name), known }))),
    (entry) => entry.key,
  );

  return (place: NameablePlace): string[] =>
    (byName.get(nameKey(place.name)) ?? []).filter(({ known }) => isKnownAs(known, place)).flatMap(({ known }) => known.altNames);
}
