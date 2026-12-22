import { z } from '@hono/zod-openapi';

export const AssemblyType = z.enum(['metropolitan', 'municipal', 'district']);
export const LocalityType = z.enum([
  'city',
  'town',
  'village',
  'hamlet',
  'suburb',
  'neighbourhood',
  'quarter',
]);

const Ref = z.object({ id: z.string(), name: z.string() });
export const RegionRef = Ref.openapi('RegionRef');
export const DistrictRef = Ref.extend({ type: AssemblyType.nullable() }).openapi('DistrictRef');
export const LocalityRef = Ref.extend({ type: LocalityType }).openapi('LocalityRef');

export const RegionSchema = z
  .object({
    id: z.string().openapi({ example: 'GH-AA' }),
    name: z.string(),
    slug: z.string(),
    capital: z.string().nullable(),
    district_count: z.number().int(),
  })
  .openapi('Region');

export const DistrictSchema = z
  .object({
    id: z.string(),
    name: z.string().openapi({ example: 'Accra Metropolitan District' }),
    slug: z.string().openapi({ example: 'accra-metropolitan' }),
    type: AssemblyType.nullable(),
    capital: z
      .string()
      .nullable()
      .openapi({ example: 'Accra', description: 'The town where the assembly sits.' }),
    region: RegionRef.nullable(),
    valid_from: z.string().nullable(),
    valid_to: z.string().nullable().openapi({ description: 'Set when a district has been split or merged.' }),
    boundary: z
      .record(z.string(), z.unknown())
      .optional()
      .openapi({ description: 'GeoJSON MultiPolygon, only with `include=boundary`.' }),
  })
  .openapi('District');

export const LocalitySchema = z
  .object({
    id: z.string(),
    name: z.string(),
    type: LocalityType,
    location: z.object({ lat: z.number(), lng: z.number() }),
    population: z.number().int().nullable(),
    region: RegionRef.nullable(),
    district: DistrictRef.nullable(),
    parent: Ref.nullable().openapi({ description: 'For neighbourhoods: the city or town they belong to.' }),
  })
  .openapi('Locality');

export const WhereSchema = z
  .object({
    location: z.object({ lat: z.number(), lng: z.number() }),
    region: RegionRef.nullable(),
    district: DistrictRef.nullable(),
    locality: LocalityRef.extend({ distance_m: z.number() }).nullable(),
    neighbourhood: Ref.extend({ distance_m: z.number() }).nullable(),
  })
  .openapi('Where');

// An id or a slug: `GH-AA` or `greater-accra`.
export const AreaKey = z.string().min(2).max(80);

export const RegionParam = z.object({ id: AreaKey.openapi({ example: 'greater-accra' }) });
export const DistrictParam = z.object({ id: AreaKey.openapi({ example: 'accra-metropolitan' }) });
export const LocalityParam = z.object({ id: z.string().regex(/^gh_lc_[0-9a-z]{12}$/) });

export const DistrictsQuery = z.object({
  region: AreaKey.optional().openapi({ description: 'Region id or slug' }),
  type: AssemblyType.optional(),
  q: z.string().trim().min(2).max(80).optional(),
  include: z.enum(['boundary']).optional(),
});

export const DistrictQuery = z.object({ include: z.enum(['boundary']).optional() });

export const LocalitiesQuery = z.object({
  q: z.string().trim().min(2).max(80).optional().openapi({ example: 'nkawkaw' }),
  type: LocalityType.optional(),
  region: AreaKey.optional(),
  district: AreaKey.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().optional().openapi({ description: 'Not used together with `q`.' }),
});

export const WhereQuery = z.object({
  lat: z.coerce.number().min(4.5).max(11.5).openapi({ example: 5.6505 }),
  lng: z.coerce.number().min(-3.5).max(1.5).openapi({ example: -0.1862 }),
});
