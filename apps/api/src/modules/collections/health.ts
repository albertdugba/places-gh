import { z } from '@hono/zod-openapi';
import type { PlaceFilters } from '../places/repository';
import { defineCollection } from './define';
import { EXAMPLES } from './examples';
import { categoriesOf, describe, listOf, splitList } from './params';

const OWNERSHIP = ['government', 'mission', 'quasi_government', 'private'] as const;

const CLINIC_TYPES = {
  clinic: 'health.clinic',
  polyclinic: 'health.polyclinic',
  chps: 'health.chps',
  maternity: 'health.maternity',
  dental: 'health.dentist',
  eye: 'health.eye_clinic',
  laboratory: 'health.laboratory',
} as const;

const CLINIC_KEYS = Object.keys(CLINIC_TYPES);

const PHARMACY_TYPES = { pharmacy: 'health.pharmacy', chemical_seller: 'health.chemical_seller' } as const;

const ownershipParam = {
  ownership: listOf(OWNERSHIP, 'ownership')
    .optional()
    .openapi({
      description:
        'Who runs it, comma-separated: `government` (Ghana Health Service, assemblies), `mission` ' +
        '(CHAG: church and Islamic hospitals), `quasi_government` (police, military, university, SSNIT), ' +
        '`private`. Only facilities whose ownership is known match; `attributes.ownership_from` says ' +
        'whether it came from an OpenStreetMap tag (`tag`), the Ministry of Health list (`moh_list`) or the name (`name`).',
      example: 'government,mission',
    }),
};

const ownershipFilter = (ownership?: string) =>
  ownership ? { attributeIn: { ownership: splitList(ownership) } } : {};

function hospitalFilters(ownership?: string, emergency?: 'yes'): PlaceFilters {
  const filters = ownershipFilter(ownership);

  return emergency ? { attributeIn: { ...filters.attributeIn, emergency: ['yes'] } } : filters;
}

export const hospitals = defineCollection({
  path: '/hospitals',
  tag: 'Health',
  summary: 'Hospitals',
  description: describe(
    'Teaching, regional, district, mission and private hospitals.',
    'Nearest hospital: `near=lat,lng`. Government and mission only: `ownership=government,mission`.',
    '',
    '`attributes.emergency` is `yes` for hospitals with an emergency unit: where OpenStreetMap',
    'records one (`emergency_from: tag`), and for government teaching, regional, district,',
    'municipal and general hospitals, which are expected to run one (`emergency_from: hospital_type`).',
  ),
  base: { category: 'health.hospital' },
  example: EXAMPLES.hospitals,
  query: {
    ...ownershipParam,
    emergency: z.enum(['yes']).optional().openapi({
      description:
        'Only hospitals with an emergency unit, recorded or expected from the hospital type (see `attributes.emergency_from`).',
      example: 'yes',
    }),
  },
  filters: (query) => hospitalFilters(query.ownership, query.emergency),
});

export const clinics = defineCollection({
  path: '/clinics',
  tag: 'Health',
  summary: 'Clinics, health centres and CHPS',
  description: describe(
    'Everything below a hospital: clinics and health centres, polyclinics, CHPS compounds,',
    'maternity homes, dental and eye clinics, and diagnostic laboratories.',
    'Filter with `type=chps` or several: `type=clinic,polyclinic`.',
  ),
  base: { categories: Object.values(CLINIC_TYPES) },
  example: EXAMPLES.clinics,
  query: {
    type: listOf(CLINIC_KEYS, 'type')
      .optional()
      .openapi({ description: `One or more of: ${CLINIC_KEYS.join(', ')}.`, example: 'chps' }),
    ...ownershipParam,
  },
  filters: (query) => ({ ...categoriesOf(CLINIC_TYPES, query.type), ...ownershipFilter(query.ownership) }),
});

export const pharmacies = defineCollection({
  path: '/pharmacies',
  tag: 'Health',
  summary: 'Pharmacies and chemical sellers',
  description: describe(
    'Pharmacies, and licensed chemical sellers (“chemical shops”) that sell over-the-counter medicine.',
    'Both by default; `type=pharmacy` for pharmacies only.',
  ),
  base: { categories: Object.values(PHARMACY_TYPES) },
  example: EXAMPLES.pharmacies,
  query: {
    type: z
      .enum(['pharmacy', 'chemical_seller'])
      .optional()
      .openapi({ description: 'Only one kind.', example: 'pharmacy' }),
  },
  filters: (query) => (query.type ? { categories: [PHARMACY_TYPES[query.type]] } : {}),
});
