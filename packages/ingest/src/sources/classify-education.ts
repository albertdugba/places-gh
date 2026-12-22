// Most Ghanaian schools are just amenity=school on OSM, so the name decides.
// Rules run most specific first; anything unmatched is basic, the commonest type.
import type { Tags } from './osm-records';
import { firstNameMatch, lookup, type NameRule } from './rules';

const NAME_RULES: NameRule[] = [
  // Levels before tertiary: "University of Ghana Basic School" is a basic school.
  {
    category: 'education.school.shs',
    test: /\b(s\.?\s?h\.?\s?s|senior high|secondary|sec\.? sch|shts|stss?)\b/i,
  },
  { category: 'education.school.jhs', test: /\b(j\.?\s?h\.?\s?s|junior high|jss)\b/i },
  { category: 'education.school.primary', test: /\bprimary\b|\bprim\.? sch/i },
  { category: 'education.school.basic', test: /\bbasic\b/i },
  { category: 'education.school.kindergarten', test: /\b(kindergarten|k\.?g\.?|nursery)\b/i },
  { category: 'education.childcare', test: /\b(cr[eè]che|day\s?care)\b/i },
  { category: 'education.university.technical', test: /\btechnical university\b/i },
  {
    category: 'education.college.nursing',
    test: /\b(nursing|midwifery|n\s*&\s*m\s*t\s*c|nmtc|health training)\b/i,
  },
  { category: 'education.college.education', test: /\bcollege of education\b|\bteacher training\b/i },
  { category: 'education.university', test: /\buniversity\b/i },
  {
    category: 'education.tvet',
    test: /\b(technical institute|technical training|training cent(re|er)|vocational|tvet|polytechnic|trade training|ntvi|opportunities industrialization)\b/i,
  },
];

// These tags are certain, so they win over the name.
const SURE_BY_AMENITY: Record<string, string> = {
  childcare: 'education.childcare',
  kindergarten: 'education.school.kindergarten',
};

const BY_AMENITY: Record<string, string> = {
  university: 'education.university',
  college: 'education.college',
};

const BY_ISCED_LEVEL: Record<string, string> = {
  '2': 'education.school.jhs',
  '1': 'education.school.primary',
};

function schoolLevel(tags: Tags) {
  const isced = tags['isced:level'] ?? '';

  if (isced.includes('3')) return 'education.school.shs';

  return lookup(BY_ISCED_LEVEL, isced) ?? 'education.school.basic';
}

export function classifyEducation(tags: Tags, name: string): string | null {
  const amenity = tags.amenity;

  return (
    lookup(SURE_BY_AMENITY, amenity) ??
    firstNameMatch(NAME_RULES, name) ??
    lookup(BY_AMENITY, amenity) ??
    (amenity === 'school' ? schoolLevel(tags) : null)
  );
}
