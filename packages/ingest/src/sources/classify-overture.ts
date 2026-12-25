// Overture paths look like "health_care > hospital > general_hospital". Broad
// branches go through the OSM name rules, so a "school" still becomes SHS or JHS.
import { denominationFromName } from '@placesgh/categories';
import { classifyEducation } from './classify-education';
import { classifyHealth } from './classify-health';
import { classifyPublic } from './classify-public';

type Classify = (name: string) => string | null;

// A rule matches when the path contains any of `any` (or is exactly `is`, or
// ends with `endsWith`) and none of `none`. The first matching rule wins.
type PathRule = {
  any?: string[];
  is?: string;
  endsWith?: string;
  none?: string[];
  category: string | Classify;
};

const HEALTH_AND_FINANCE: PathRule[] = [
  { any: ['ambulance_or_ems_service'], category: 'emergency.ambulance' },
  { any: ['health_care > hospital'], category: (name) => classifyHealth({ amenity: 'hospital' }, name) },
  { any: ['pharmacy_and_drug_store'], category: (name) => classifyHealth({ amenity: 'pharmacy' }, name) },
  { any: ['dental_clinic'], category: 'health.dentist' },
  { any: ['diagnostics_imaging_or_lab_service'], category: 'health.laboratory' },
  { any: ['vision_or_eye_care_clinic'], category: 'health.eye_clinic' },
  { any: ['maternity_center', 'midwifery'], category: 'health.maternity' },
  {
    any: ['outpatient_care_facility', 'emergency_or_urgent_care_facility'],
    category: (name) => classifyHealth({ amenity: 'clinic' }, name),
  },
  { is: 'health_care', category: (name) => classifyHealth({}, name) },
  { any: ['financial_service > atm'], category: 'finance.atm' },
  { any: ['bank_or_credit_union > bank'], category: 'finance.bank' },
  { endsWith: 'bank_or_credit_union', category: 'finance.bank' },
  { any: ['currency_exchange'], category: 'finance.forex_bureau' },
];

const WORSHIP: PathRule[] = [
  { any: ['christian_place_of_worship'], category: 'religion.church' },
  { any: ['muslim_place_of_worship'], category: 'religion.mosque' },
];

// Overture's own `coworking_space` path and `event_venue` path are not used: in
// Ghana the first holds mis-tagged companies and the second is dominated by
// church auditoriums and university lecture halls. Coworking is read from the
// name instead (below); event spaces come from OSM, where the tagging is clean.

// Serviced-office and coworking brands, recognised wherever they appear.
const COWORKING_BRANDS = ['regus', 'africaworks', 'workshed', 'servcorp', 'impact hub', 'hapaspace', 'ispace'];

// Unambiguous coworking words in a name. Overture often files these under a
// generic business path (real estate, rental, office, cafe), so the name is the
// only reliable signal.
const COWORKING_WORDS = [
  'coworking',
  'co-working',
  'co working',
  'workspace',
  'work space',
  'hot desk',
  'hotdesk',
  'serviced office',
  'shared office',
];

const COWORKING_PATHS = [
  'professional_service',
  'real_estate_service',
  'rental_service',
  'corporate_or_business_office',
  'office',
  'cafe',
];

function classifyCoworking(path: string, name: string): string | null {
  const lower = name.toLowerCase();

  if (COWORKING_BRANDS.some((brand) => lower.includes(brand))) return 'business.coworking';
  if (COWORKING_PATHS.some((segment) => path.includes(segment)) && COWORKING_WORDS.some((word) => lower.includes(word))) {
    return 'business.coworking';
  }

  return null;
}

const EDUCATION_AND_PUBLIC: PathRule[] = [
  { any: ['child_care_and_day_care'], category: 'education.childcare' },
  { any: ['nursing_school'], category: 'education.college.nursing' },
  { any: ['vocational_and_technical_school'], category: 'education.tvet' },
  { any: ['college_university'], category: (name) => classifyEducation({ amenity: 'university' }, name) },
  {
    any: ['kindergarten', 'preschool'],
    category: (name) => classifyEducation({ amenity: 'kindergarten' }, name),
  },
  {
    any: ['high_school'],
    category: (name) => classifyEducation({ amenity: 'school', 'isced:level': '3' }, name),
  },
  {
    any: ['middle_school'],
    category: (name) => classifyEducation({ amenity: 'school', 'isced:level': '2' }, name),
  },
  {
    any: ['elementary_school'],
    category: (name) => classifyEducation({ amenity: 'school', 'isced:level': '1' }, name),
  },
  { any: ['place_of_learning > school'], category: (name) => classifyEducation({ amenity: 'school' }, name) },
  { is: 'education', category: (name) => classifyEducation({}, name) },
  { any: ['police_station'], category: 'emergency.police' },
  { any: ['fire_station'], category: 'emergency.fire_station' },
  { any: ['jail_or_prison'], category: 'government.prison' },
  { any: ['courthouse'], category: 'justice.court' },
  {
    any: ['shipping_or_delivery_service > post_office'],
    category: (name) => classifyPublic({ amenity: 'post_office' }, name),
  },
  {
    any: ['government_office'],
    none: ['embassy', 'chambers_of_commerce'],
    category: (name) => classifyPublic({ office: 'government' }, name),
  },
  {
    any: ['electric_utility_provider', 'water_utility_provider'],
    category: (name) => classifyPublic({}, name),
  },
];

const NOT_WORSHIP =
  /\b(office|offices|secretariat|headquarters|hq|school|college|university|academy|institute|seminary|radio|tv|media|fm|bookshop|bookstore|foundation|ngo|youth|choir|fellowship|ministries office|hospital|clinic|guest ?house|hotel)\b/i;

// "Rev. Kofi Mensah" is a person's page; "Rev. Dagadu Memorial Methodist Church" is a church.
const CHURCH_WORD = /\b(church|chapel|temple|cathedral|memorial|ministr(y|ies)|assembly|mosque|masjid|tabernacle|sanctuary)\b/i;

const PERSON = /^(rev|reverend|pastor|bishop|apostle|prophet|prophetess|evangelist|dr|mr|mrs|elder|deacon|deaconess)\b/i;

function matches(rule: PathRule, path: string) {
  const hasAny = rule.any === undefined || rule.any.some((segment) => path.includes(segment));
  const isExactly = rule.is === undefined || path === rule.is;
  const endsRight = rule.endsWith === undefined || path.endsWith(rule.endsWith);
  const hasNone = !rule.none?.some((segment) => path.includes(segment));

  return hasAny && isExactly && endsRight && hasNone;
}

// undefined: no rule matched. null: a rule matched and says it isn't a place we keep.
function applyRules(rules: PathRule[], path: string, name: string): string | null | undefined {
  const rule = rules.find((candidate) => matches(candidate, path));
  if (!rule) return undefined;

  return typeof rule.category === 'string' ? rule.category : rule.category(name);
}

const isWorshipPath = (path: string) => path.includes('place_of_worship') || path.includes('religious_organization');

const isNotWorship = (name: string) => NOT_WORSHIP.test(name) || (PERSON.test(name) && !CHURCH_WORD.test(name));

// Facebook "religious organisations" count only when the name says what they are.
function classifyReligiousOrganization(name: string) {
  if (/\b(church|chapel|cathedral|parish|tabernacle)\b/i.test(name)) return 'religion.church';

  const body = denominationFromName(name);
  if (body === 'ahmadiyya') return 'religion.mosque';
  if (body && /\b(temple|assembly|sanctuary|centre|center|cathedral|branch|district)\b/i.test(name)) {
    return 'religion.church';
  }

  if (/\b(mosque|masjid)\b/i.test(name)) return 'religion.mosque';

  return null;
}

export function classifyOverture(path: string, name: string): string | null {
  const healthOrFinance = applyRules(HEALTH_AND_FINANCE, path, name);
  if (healthOrFinance !== undefined) return healthOrFinance;

  if (isWorshipPath(path) && isNotWorship(name)) return null;

  const worship = applyRules(WORSHIP, path, name);
  if (worship !== undefined) return worship;

  if (path.includes('religious_organization')) return classifyReligiousOrganization(name);

  const educationOrPublic = applyRules(EDUCATION_AND_PUBLIC, path, name);
  if (educationOrPublic !== undefined) return educationOrPublic;

  return classifyCoworking(path, name);
}
