import { type Denomination, isGenericName } from '@placesgh/categories';
import { lookup } from './sources/rules';

// Is a record from one source a place we already have from another? The
// database supplies nearby candidates; decideMatch picks one or none.

// Metres within which two records of a kind may be the same place.
const RADIUS_BY_CATEGORY: Record<string, number> = {
  // Malls have rows of ATMs from different banks.
  'finance.atm': 40,
  'finance.bank': 80,
  'finance.forex_bureau': 80,
};

// First match wins. Campuses come first: one source pins the gate, another the middle.
const RADIUS_BY_PATTERN: [RegExp, number][] = [
  [/^(education\.(university|college)|health\.hospital|justice\.|government\.(prison|ministry))/, 300],
  [/^education\./, 200],
];

const DEFAULT_RADIUS_M = 150;

export function matchRadius(category: string): number {
  return (
    lookup(RADIUS_BY_CATEGORY, category) ?? RADIUS_BY_PATTERN.find(([pattern]) => pattern.test(category))?.[1] ?? DEFAULT_RADIUS_M
  );
}

// Sources disagree on fine detail (clinic or hospital, basic school or JHS), so
// close kinds share a group. Neighbours that are different things stay apart:
// an ATM and its bank branch, a hospital and its pharmacy.
export function categoryGroup(category: string): string {
  if (/^education\.(school|childcare)/.test(category)) return 'education.school';
  if (/^education\.(college|university|tvet)/.test(category)) return 'education.tertiary';
  if (/^health\.(hospital|polyclinic|clinic|chps|maternity)$/.test(category)) return 'health.facility';
  if (/^health\.(pharmacy|chemical_seller)$/.test(category)) return 'health.medicines';
  return category;
}

// Words that say what a place is, not which one it is.
const GENERIC =
  /\b(the|of|and|ltd|limited|atm|bank|branch|church|chapel|assembly|congregation|parish|society|diocese|international|ministry|ministries|mosque|masjid|school|basic|primary|jhs|shs|senior|junior|high|college|university|clinic|hospital|health|centre|center|pharmacy|chemist|chemicals?|police|station|post|office|court|district|municipal|metropolitan)\b/g;

export function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/\bsch\b\.?/g, 'school')
    .replace(/\bst\b\.?/g, 'saint')
    .replace(/\bint'?l\b|\bint\b\.?/g, 'international')
    .replace(/\bicgc\b/g, 'international central gospel church')
    .replace(/\bpcg\b/g, 'presbyterian church of ghana')
    .replace(/\bsda\b|\bs\.d\.a\b\.?/g, 'seventh day adventist')
    .replace(/\ba\/g\b/g, 'assemblies of god')
    .replace(/\bpiwc\b/g, 'pentecost international worship centre')
    .replace(/\bcentre\b/g, 'center')
    .replace(/\bmeth\b\.?/g, 'methodist')
    .replace(/\bpresby\b/g, 'presbyterian')
    .replace(/\bcath\b\.?/g, 'catholic')
    .replace(/\bs\.?\s?h\.?\s?s\b/g, 'shs')
    .replace(/\bj\.?\s?h\.?\s?s\b/g, 'jhs')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// The words that identify this particular place, e.g. "korle bu teaching".
export function distinctiveWords(name: string): string[] {
  return normalizeName(name)
    .replace(GENERIC, ' ')
    .split(' ')
    .filter((w) => w.length > 1);
}

export type Candidate = {
  placeId: string;
  name: string;
  altNames: string[];
  category: string;
  distance: number;
  similarity: number;
  denomination?: string | null;
};

export type MatchInput = { name: string; category: string; denomination?: string | null };

const BRANCH_RADIUS_M = 40;
const GENERIC_NAME_RADIUS_M = 25;
const SIMILAR_NAMES = 0.7;

function isSameKindNearby(record: MatchInput, candidate: Candidate, radius: number): boolean {
  return categoryGroup(candidate.category) === categoryGroup(record.category) && candidate.distance <= radius;
}

// "Ebenezer Methodist" and "Ebenezer Presbyterian" are two churches.
function isOtherChurchBody(record: MatchInput, candidate: Candidate): boolean {
  return Boolean(record.denomination && candidate.denomination && record.denomination !== candidate.denomination);
}

const SENIOR = /\b(shs|senior high)\b/;
const BELOW_SENIOR = /\b(basic|primary|nursery|kindergarten|jhs|junior high)\b/;

function namedLevel(name: string): 'senior' | 'below' | null {
  const text = normalizeName(name);
  const senior = SENIOR.test(text);

  if (senior === BELOW_SENIOR.test(text)) return null;

  return senior ? 'senior' : 'below';
}

function isOtherSchoolLevel(record: MatchInput, candidate: Candidate): boolean {
  const level = namedLevel(record.name);
  const otherLevel = namedLevel(candidate.name);

  return Boolean(level && otherLevel && level !== otherLevel);
}

// A pin named only after its church body is the named branch right beside it.
function isBranchOfGenericPin(record: MatchInput, candidate: Candidate): boolean {
  const bothKnown = record.denomination && candidate.denomination;
  if (!bothKnown || candidate.distance > BRANCH_RADIUS_M) return false;

  const body = record.denomination as Denomination;

  return isGenericName(candidate.name, body) || isGenericName(record.name, body);
}

// Names like "ATM" or "Methodist Church" are everywhere, so they only match
// the same name practically on top of each other.
function genericNamesAgree(record: MatchInput, otherName: string, candidate: Candidate): boolean {
  return normalizeName(otherName) === normalizeName(record.name) && candidate.distance <= GENERIC_NAME_RADIUS_M;
}

// One name's distinctive words all appear in the other's, or the names are very
// similar overall. Sharing a single word is not enough.
function distinctiveNamesAgree(words: string[], theirs: string[], candidate: Candidate): boolean {
  const isSubset = words.every((word) => theirs.includes(word)) || theirs.every((word) => words.includes(word));

  return isSubset || candidate.similarity >= SIMILAR_NAMES;
}

function namesAgree(record: MatchInput, words: string[], candidate: Candidate): boolean {
  let agree = isBranchOfGenericPin(record, candidate);

  for (const otherName of [candidate.name, ...candidate.altNames]) {
    const theirs = distinctiveWords(otherName);

    agree ||=
      words.length === 0 || theirs.length === 0
        ? genericNamesAgree(record, otherName, candidate)
        : distinctiveNamesAgree(words, theirs, candidate);
  }

  return agree;
}

const matchScore = (candidate: Candidate, radius: number) => candidate.similarity - candidate.distance / radius / 2;

export function decideMatch(record: MatchInput, candidates: Candidate[]): Candidate | null {
  const radius = matchRadius(record.category);
  const words = distinctiveWords(record.name);

  const matches = candidates.filter(
    (candidate) =>
      isSameKindNearby(record, candidate, radius) &&
      !isOtherChurchBody(record, candidate) &&
      !isOtherSchoolLevel(record, candidate) &&
      namesAgree(record, words, candidate),
  );

  const ranked = matches.map((candidate) => ({ candidate, score: matchScore(candidate, radius) })).sort((a, b) => b.score - a.score);

  return ranked[0]?.candidate ?? null;
}

// The chance that at least one independent source is right, capped below certainty.
export function combinedConfidence(current: number, incoming: number): number {
  return Math.min(0.95, Math.round((1 - (1 - current) * (1 - incoming)) * 100) / 100);
}
