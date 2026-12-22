// Add a spelling to `osm` when the importer reports an unknown value.

export const DENOMINATIONS = {
  // Christian
  catholic: { name: 'Catholic', osm: ['roman_catholic', 'catholic', 'greek_catholic', 'old_catholic'] },
  methodist: { name: 'Methodist', osm: ['methodist', 'united_methodist'] },
  presbyterian: { name: 'Presbyterian', osm: ['presbyterian', 'orthodox_presbyterian_church', 'reformed'] },
  evangelical_presbyterian: { name: 'Evangelical Presbyterian (E.P.)', osm: ['evangelical_presbyterian'] },
  anglican: { name: 'Anglican', osm: ['anglican'] },
  baptist: { name: 'Baptist', osm: ['baptist'] },
  pentecostal: { name: 'Pentecostal', osm: ['pentecostal'] },
  church_of_pentecost: { name: 'The Church of Pentecost', osm: ['church_of_pentecost', 'pentecost'] },
  icgc: {
    name: 'International Central Gospel Church (ICGC)',
    osm: ['icgc', 'international_central_gospel_church'],
  },
  lighthouse_chapel: { name: 'Lighthouse Chapel International', osm: ['lighthouse_chapel', 'lighthouse'] },
  action_chapel: { name: 'Action Chapel International', osm: ['action_chapel'] },
  charismatic: { name: 'Charismatic (other)', osm: ['charismatic', 'charimatic', 'christmatic'] },
  apostolic: { name: 'Apostolic Church', osm: ['apostolic', 'apostolic_church_ghana'] },
  christ_apostolic: { name: 'Christ Apostolic Church', osm: ['christ_apostolic', 'christ_apostolic_church'] },
  new_apostolic: { name: 'New Apostolic Church', osm: ['new_apostolic'] },
  assemblies_of_god: { name: 'Assemblies of God', osm: ['assemblies_of_god', 'assembly_of_god'] },
  seventh_day_adventist: { name: 'Seventh-day Adventist', osm: ['seventh_day_adventist', 'adventist'] },
  deeper_life: {
    name: 'Deeper Life Bible Church',
    osm: ['deeper_life', 'deeper life', 'deeper_life_bible_church'],
  },
  church_of_christ: { name: 'Church of Christ', osm: ['church_of_christ', 'churches_of_christ'] },
  evangelical: {
    name: 'Evangelical',
    osm: ['evangelical', 'global_evangelical', 'global_evangelical_church'],
  },
  jehovahs_witness: { name: "Jehovah's Witnesses", osm: ['jehovahs_witness'] },
  latter_day_saints: { name: 'Latter-day Saints', osm: ['mormon', 'latter_day_saints'] },
  salvation_army: { name: 'Salvation Army', osm: ['salvation_army'] },
  orthodox: { name: 'Orthodox', osm: ['orthodox'] },
  protestant: { name: 'Protestant (other)', osm: ['protestant'] },
  interdenominational: { name: 'Interdenominational', osm: ['nondenominational', 'interdenominational'] },
  // Muslim
  sunni: { name: 'Sunni', osm: ['sunni'] },
  ahmadiyya: { name: 'Ahmadiyya', osm: ['ahmadiyya'] },
  shia: { name: 'Shia', osm: ['shia'] },
  tijaniyya: { name: 'Tijaniyya', osm: ['tijaniyya'] },
} as const satisfies Record<string, { name: string; osm: readonly string[] }>;

export type Denomination = keyof typeof DENOMINATIONS;

export const DENOMINATION_KEYS = Object.keys(DENOMINATIONS) as Denomination[];

export const MUSLIM_DENOMINATIONS: Denomination[] = ['sunni', 'ahmadiyya', 'shia', 'tijaniyya'];

const isMuslim = new Set(MUSLIM_DENOMINATIONS);

export const CHRISTIAN_DENOMINATIONS = DENOMINATION_KEYS.filter(
  (denomination) => !isMuslim.has(denomination),
);

const denominationBySpelling = new Map<string, Denomination>(
  Object.entries(DENOMINATIONS).flatMap(([key, denomination]) =>
    denomination.osm.map((spelling): [string, Denomination] => [spelling, key as Denomination]),
  ),
);

// OSM tags are often missing or vague ("pentecostal" on an ICGC branch) when
// the name says it plainly. More specific patterns come first.
const NAME_RULES: [RegExp, Denomination][] = [
  [/\bicgc\b|central gospel/i, 'icgc'],
  [/church of pentecost/i, 'church_of_pentecost'],
  // Also "Church of the Pentecost", "Church Pentecost" and "curch of Pentecost".
  [/\bc[hu]*rch\s+(?:of\s+|d\s+)?(?:the\s+)?pentecost\b/i, 'church_of_pentecost'],
  // PIWC: the Church of Pentecost's Pentecost International Worship Centres.
  [/\bpiwc\b|pentecost international worship cent/i, 'church_of_pentecost'],
  // Ghanaians write the Church of Pentecost as "COP"; "COC" is the Church of Christ.
  [/\bcop\b/i, 'church_of_pentecost'],
  // In Ghana "Kweiman Pentecost" is the Church of Pentecost; "Pentecostal" and other bodies are not.
  [/^(?!.*(?:apostolic|\be\.?\s?a\b)).*\bpentecost\b(?!al)/i, 'church_of_pentecost'],
  [/light\s?house chapel/i, 'lighthouse_chapel'],
  [/action chapel/i, 'action_chapel'],
  [/evangelical presbyterian|\be\.\s?p\.?\s+church\b/i, 'evangelical_presbyterian'],
  [/global evangelical/i, 'evangelical'],
  [/presbyterian|\bpresby\b/i, 'presbyterian'],
  [/methodist/i, 'methodist'],
  [/catholic/i, 'catholic'],
  [/anglican/i, 'anglican'],
  [/assembl(y|ies) of god/i, 'assemblies_of_god'],
  [/adventist|\bs\.?d\.?a\.?\b/i, 'seventh_day_adventist'],
  [/christ apostolic/i, 'christ_apostolic'],
  [/new apostolic/i, 'new_apostolic'],
  [/apostolic church/i, 'apostolic'],
  [/deeper life/i, 'deeper_life'],
  [/baptist/i, 'baptist'],
  [/salvation army/i, 'salvation_army'],
  [/kingdom hall|jehovah/i, 'jehovahs_witness'],
  [/latter[-\s]day saints/i, 'latter_day_saints'],
  [/church(es)? of christ\b/i, 'church_of_christ'],
  [/ahmadiyy?a|ahmaddiy?a/i, 'ahmadiyya'],
];

export function denominationFromName(name: string): Denomination | null {
  for (const [pattern, key] of NAME_RULES) {
    if (pattern.test(name)) return key;
  }

  return null;
}

// A specific name beats the OSM tag, which is often missing or generic.
export function inferDenomination(
  name: string,
  osmValue: string | undefined,
): { denomination: Denomination; from: 'name' | 'tag' } | null {
  const fromName = denominationFromName(name);
  if (fromName) return { denomination: fromName, from: 'name' };

  const fromTag = normalizeDenomination(osmValue);
  return fromTag ? { denomination: fromTag, from: 'tag' } : null;
}

// "Roman_Catholic " → 'catholic'
export function normalizeDenomination(raw: string | undefined): Denomination | null {
  if (!raw) return null;

  const lowered = raw.trim().toLowerCase();
  const key = lowered.replace(/[\s-]+/g, '_');

  return denominationBySpelling.get(key) ?? denominationBySpelling.get(lowered) ?? null;
}
