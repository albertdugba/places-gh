// Many branches are mapped with only the denomination as their name, such as
// "ICGC". Each is a real, separate branch that needs its area to tell it apart.
import { DENOMINATIONS, type Denomination } from './denominations';

const ALIASES: Partial<Record<Denomination, string[]>> = {
  icgc: ['icgc', 'central gospel', 'international central gospel'],
  church_of_pentecost: ['church of pentecost', 'pentecost', 'cop'],
  lighthouse_chapel: ['lighthouse chapel', 'lighthouse'],
  action_chapel: ['action chapel'],
  methodist: ['methodist'],
  presbyterian: ['presbyterian', 'presby'],
  evangelical_presbyterian: ['evangelical presbyterian', 'e p church', 'ep church'],
  catholic: ['roman catholic', 'catholic', 'rc'],
  anglican: ['anglican'],
  baptist: ['baptist'],
  assemblies_of_god: ['assemblies of god', 'assembly of god'],
  seventh_day_adventist: ['seventh day adventist', 'seventh-day adventist', 'adventist', 'sda'],
  deeper_life: ['deeper life bible church', 'deeper life'],
  christ_apostolic: ['christ apostolic', 'cac'],
  new_apostolic: ['new apostolic'],
  apostolic: ['apostolic church'],
  church_of_christ: ['church of christ', 'churches of christ'],
  jehovahs_witness: ['kingdom hall of jehovahs witnesses', 'kingdom hall', 'jehovahs witnesses', 'jehovah'],
  latter_day_saints: ['latter day saints', 'latter-day saints', 'lds', 'mormon'],
  salvation_army: ['salvation army'],
};

const SHORT_NAMES: Partial<Record<Denomination, string>> = {
  icgc: 'ICGC',
  church_of_pentecost: 'Church of Pentecost',
  lighthouse_chapel: 'Lighthouse Chapel',
  action_chapel: 'Action Chapel',
  methodist: 'Methodist Church',
  presbyterian: 'Presbyterian Church',
  evangelical_presbyterian: 'E.P. Church',
  catholic: 'Catholic Church',
  anglican: 'Anglican Church',
  baptist: 'Baptist Church',
  assemblies_of_god: 'Assemblies of God',
  seventh_day_adventist: 'Seventh-day Adventist Church',
  deeper_life: 'Deeper Life Bible Church',
  christ_apostolic: 'Christ Apostolic Church',
  new_apostolic: 'New Apostolic Church',
  apostolic: 'Apostolic Church',
  church_of_christ: 'Church of Christ',
  jehovahs_witness: "Kingdom Hall of Jehovah's Witnesses",
  latter_day_saints: 'Latter-day Saints',
  salvation_army: 'Salvation Army',
};

const FILLER_WORDS = new Set([
  'the',
  'a',
  'of',
  'church',
  'churches',
  'chapel',
  'international',
  'intl',
  'int',
  'ghana',
  'gh',
  'branch',
  'assembly',
  'parish',
  'society',
]);

const normalize = (text: string) =>
  ` ${text
    .toLowerCase()
    .replace(/['’`.]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `;

const withoutPhrase = (text: string, phrase: string) => text.split(` ${normalize(phrase).trim()} `).join(' ');

const words = (text: string) => text.split(' ').filter(Boolean);

function namesFor(denomination: Denomination): string[] {
  const official = DENOMINATIONS[denomination].name.replace(/\(.*?\)/g, '');

  return [...(ALIASES[denomination] ?? []), official, SHORT_NAMES[denomination] ?? ''].sort(
    (a, b) => b.length - a.length,
  );
}

// "ICGC" and "International Central Gospel Church" are generic;
// "ICGC Christ Temple" and "Wesley Methodist Cathedral" are not.
export function isGenericName(name: string, denomination: Denomination): boolean {
  let rest = normalize(name);

  for (const phrase of namesFor(denomination)) {
    if (phrase) rest = withoutPhrase(rest, phrase);
  }

  return words(rest).every((word) => FILLER_WORDS.has(word));
}

// ("ICGC", icgc, "Osu") → "ICGC, Osu"; null when the name already tells the branch apart.
export function branchLabel(name: string, denomination: Denomination | undefined, area: string | null) {
  if (!denomination || !area || !SHORT_NAMES[denomination]) return null;

  return isGenericName(name, denomination) ? `${SHORT_NAMES[denomination]}, ${area}` : null;
}

function longestAliasIn(text: string): { key: Denomination; phrase: string } | undefined {
  let best: { key: Denomination; phrase: string } | undefined;

  for (const [key, phrases] of Object.entries(ALIASES) as [Denomination, string[]][]) {
    for (const phrase of phrases) {
      const normalized = normalize(phrase);
      const isLonger = !best || normalized.length > normalize(best.phrase).length;

      if (text.includes(normalized) && isLonger) best = { key, phrase };
    }
  }

  return best;
}

// "icgc osu" → { denominations: ['icgc'], rest: 'osu' }
export function denominationSearch(query: string): { denominations: Denomination[]; rest: string } | null {
  const text = normalize(query);
  const best = longestAliasIn(text);

  if (!best) return null;

  const rest = words(withoutPhrase(text, best.phrase))
    .filter((word) => !FILLER_WORDS.has(word))
    .join(' ');

  return { denominations: [best.key], rest };
}
