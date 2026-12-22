// OSM tags health facilities loosely (a CHPS compound as a clinic, a chemical
// shop as a pharmacy), so the name decides first. Rules run most specific first.
import type { Tags } from './osm-records';
import { firstNameMatch, firstTagMatch, lookup, type NameRule, type TagRule } from './rules';

const NAME_RULES: NameRule[] = [
  { category: 'health.chps', test: /\bc\.?\s?h\.?\s?p\.?\s?s\b|\bchps\b|community[- ]based health/i },
  { category: 'health.maternity', test: /\bmaternity\b|\bbirth(ing)? (home|cent(re|er))\b/i },
  { category: 'health.polyclinic', test: /\bpol[iy]\s?clinic\b/i },
  {
    category: 'health.eye_clinic',
    test: /\b(eye (clinic|cent(re|er)|care|hospital)|optical|optician|ophthalm)/i,
  },
  { category: 'health.dentist', test: /\bdental\b|\bdentist/i },
  {
    category: 'health.laboratory',
    test: /\b(laborator(y|ies)|diagnostic|med(ical)?\s?lab|imaging|scan (centre|center)|x-?ray)\b/i,
  },
  { category: 'health.clinic', test: /\b(physio(therapy)?|rehabilitation|rehab)\b/i },
  { category: 'health.chemical_seller', test: /\bchemicals?\b|\bdrug store\b/i },
  { category: 'health.pharmacy', test: /\bpharmac(y|ie)\b/i },
  // "Hospital" last among names, since "X Hospital Pharmacy" is a pharmacy.
  { category: 'health.hospital', test: /\bhospital\b/i },
  { category: 'health.clinic', test: /\b(clinic|health cent(re|er)|medical cent(re|er)|health post)\b/i },
];

const TAG_RULES: TagRule[] = [
  ['amenity', ['hospital'], 'health.hospital'],
  ['healthcare', ['hospital'], 'health.hospital'],
  ['amenity', ['dentist'], 'health.dentist'],
  ['healthcare', ['dentist'], 'health.dentist'],
  ['healthcare', ['laboratory'], 'health.laboratory'],
  ['healthcare', ['birthing_centre', 'midwife'], 'health.maternity'],
  ['healthcare', ['optometrist'], 'health.eye_clinic'],
  ['shop', ['chemist'], 'health.chemical_seller'],
  ['amenity', ['pharmacy'], 'health.pharmacy'],
  ['healthcare', ['pharmacy'], 'health.pharmacy'],
  ['amenity', ['clinic', 'doctors'], 'health.clinic'],
  ['healthcare', ['clinic', 'centre'], 'health.clinic'],
];

export function classifyHealth(tags: Tags, name: string): string | null {
  return firstNameMatch(NAME_RULES, name) ?? firstTagMatch(TAG_RULES, tags);
}

// Mission means CHAG members, run by churches and Islamic bodies; quasi-government
// means police, military, university and SSNIT hospitals. The name is used only
// when it makes ownership plain.
export type Ownership = 'government' | 'mission' | 'quasi_government' | 'private';

const OPERATOR_TYPES: Record<string, Ownership> = {
  government: 'government',
  public: 'government',
  religious: 'mission',
  private: 'private',
  ngo: 'private',
  community: 'government',
};

// Saints' names count only for hospitals: plenty of private clinics are "St. X Clinic".
const SAINT = /\b(st\.?|saint)\s/i;
const MISSION =
  /\b(catholic|methodist|presby(terian)?|anglican|sda|seventh[- ]day|adventist|baptist|pentecost|evangelical|lutheran|ahmadiyya|islamic|muslim|holy family|mission|christian (medical|health))\b/i;
const QUASI = /\b(police|military|armed forces|37|university|ssnit|cocoa clinic|vra|ecg|gbc|ghana ports)\b/i;
const GOVERNMENT =
  /\b(government|municipal|metropolitan|district|regional|teaching|polyclinic|health cent(re|er)|chps|ghs)\b/i;

type OwnershipGuess = { ownership: Ownership; from: 'tag' | 'name' };

function ownershipFromTags(tags: Tags): Ownership | undefined {
  const tagged = lookup(OPERATOR_TYPES, tags['operator:type']);
  if (tagged) return tagged;

  const operator = tags.operator ?? '';
  if (/ghana health service|\bghs\b|ministry of health/i.test(operator)) return 'government';
  if (/\bchag\b|christian health association/i.test(operator)) return 'mission';

  return undefined;
}

function ownershipFromName(name: string): Ownership | undefined {
  if (MISSION.test(name) || (SAINT.test(name) && /\bhospital\b/i.test(name))) return 'mission';
  if (QUASI.test(name)) return 'quasi_government';
  if (GOVERNMENT.test(name)) return 'government';

  return undefined;
}

export function inferOwnership(tags: Tags, name: string): OwnershipGuess | null {
  const fromTags = ownershipFromTags(tags);
  if (fromTags) return { ownership: fromTags, from: 'tag' };

  const fromName = ownershipFromName(name);
  if (fromName) return { ownership: fromName, from: 'name' };

  return null;
}

// An OSM emergency tag wins; otherwise government hospitals of these kinds are expected to run one.
const EMERGENCY_BY_TYPE =
  /\b(teaching|regional|district|municipal|metropolitan|metro|general|government|gov'?t)\s+hospital\b|\bteaching hospital\b/i;

export function hospitalEmergency(
  tags: Tags,
  name: string,
): { emergency: 'yes' | 'no'; from: 'tag' | 'hospital_type' } | null {
  const tag = tags.emergency;
  if (tag === 'yes' || tag === 'no') return { emergency: tag, from: 'tag' };
  if (EMERGENCY_BY_TYPE.test(name)) return { emergency: 'yes', from: 'hospital_type' };
  return null;
}
