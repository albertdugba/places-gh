import { AGENCIES, type Agency, COURT_LEVELS } from '@placesgh/categories';
import { defineCollection } from './define';
import { EXAMPLES } from './examples';
import { categoriesOf, describe, listOf, splitList } from './params';

const EMERGENCY_TYPES = {
  police: 'emergency.police',
  fire: 'emergency.fire_station',
  ambulance: 'emergency.ambulance',
} as const;

const GOVERNMENT_TYPES = {
  assembly: 'government.assembly',
  ministry: 'government.ministry',
  office: 'government.office',
  post_office: 'government.post_office',
  prison: 'government.prison',
} as const;

const GOVERNMENT_KEYS = Object.keys(GOVERNMENT_TYPES);

const AGENCY_KEYS = Object.keys(AGENCIES) as Agency[];

const agencyList = AGENCY_KEYS.map((key) => `\`${key}\` (${AGENCIES[key].name})`).join(', ');

export const emergency = defineCollection({
  path: '/emergency',
  tag: 'Emergency services',
  summary: 'Police, fire and ambulance stations',
  description: describe(
    'Ghana Police Service stations, Ghana National Fire Service stations and National Ambulance',
    'Service stations. Nearest police station: `type=police&near=lat,lng`.',
    '',
    'In an emergency, call **112**, or 191 (police), 192 (fire), 193 (ambulance).',
  ),
  base: { categories: Object.values(EMERGENCY_TYPES) },
  example: EXAMPLES.emergency,
  query: {
    type: listOf(Object.keys(EMERGENCY_TYPES), 'type')
      .optional()
      .openapi({ description: 'One or more of: police, fire, ambulance.', example: 'police' }),
  },
  filters: (query) => categoriesOf(EMERGENCY_TYPES, query.type),
});

export const government = defineCollection({
  path: '/government',
  tag: 'Government',
  summary: 'Assemblies, ministries and state offices',
  description: describe(
    'District assembly offices, ministries, state agencies, post offices and prisons.',
    'Find the nearest office of one agency with `agency=dvla&near=lat,lng`.',
    '',
    `Agencies: ${agencyList}.`,
  ),
  base: { categories: Object.values(GOVERNMENT_TYPES) },
  example: EXAMPLES.government,
  query: {
    type: listOf(GOVERNMENT_KEYS, 'type')
      .optional()
      .openapi({ description: `One or more of: ${GOVERNMENT_KEYS.join(', ')}.`, example: 'office' }),
    agency: listOf(AGENCY_KEYS, 'agency')
      .optional()
      .openapi({ description: 'One or more agencies, comma-separated.', example: 'dvla,passport' }),
  },
  filters: (query) => ({
    ...categoriesOf(GOVERNMENT_TYPES, query.type),
    ...(query.agency ? { attributeIn: { agency: splitList(query.agency) } } : {}),
  }),
});

export const courts = defineCollection({
  path: '/courts',
  tag: 'Justice',
  summary: 'Courts',
  description: describe(
    'The Supreme Court, Court of Appeal, High Courts (including commercial and land divisions),',
    'Circuit and District courts. `attributes.court_level` is read from the name; `other` when it',
    'doesn’t say.',
  ),
  base: { category: 'justice.court' },
  example: EXAMPLES.courts,
  query: {
    level: listOf(COURT_LEVELS, 'level')
      .optional()
      .openapi({ description: `One or more of: ${COURT_LEVELS.join(', ')}.`, example: 'high,circuit' }),
  },
  filters: (query) => (query.level ? { attributeIn: { court_level: splitList(query.level) } } : {}),
});
