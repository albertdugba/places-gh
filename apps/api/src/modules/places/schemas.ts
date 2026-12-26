import { z } from '@hono/zod-openapi';
import { categories } from '@placesgh/categories';
import { DistrictRef, LocalityRef, RegionRef } from '../areas/schemas';

// 'education.school.shs' → ['education', 'education.school', 'education.school.shs']
const prefixesOf = (id: string) => id.split('.').map((_, index, parts) => parts.slice(0, index + 1).join('.'));

// Every id and group, so the docs show a dropdown and typos fail with a clear message.
const categoryValues = [...new Set(categories.flatMap((category) => prefixesOf(category.id)))].sort() as [string, ...string[]];

const IncludeUnverified = z.coerce.boolean().default(false).openapi({
  description:
    'Include single-source Overture leads whose coordinates have not been independently checked. Defaults to false so map pins are safe to navigate to.',
});

export const CategoryParam = z.enum(categoryValues).openapi({
  description: 'A category or a group: `education` matches every school; `finance.atm` only ATMs.',
  example: 'finance.atm',
});

export const commonQuery = {
  q: z.string().trim().min(2).max(100).optional().openapi({ description: 'Search by name. Tolerates typos: `achimota`, `prempe`.' }),
  near: z
    .string()
    .regex(/^-?\d+(\.\d+)?,\s*-?\d+(\.\d+)?$/, 'use "lat,lng", e.g. 5.6037,-0.1870')
    .optional()
    .openapi({
      description: 'Only places near this point, closest first: `lat,lng`.',
      example: '5.6037,-0.1870',
    }),
  radius: z.coerce
    .number()
    .int()
    .min(10)
    .max(50_000)
    .default(2000)
    .openapi({ description: 'Search radius in metres when `near` is set (max 50 km).' }),
  region: z.string().optional().openapi({ description: 'Region id or slug', example: 'greater-accra' }),
  district: z.string().optional().openapi({ description: 'District id or slug', example: 'accra-metropolitan' }),
  locality: z
    .string()
    .regex(/^gh_lc_[0-9a-z]{12}$/)
    .optional()
    .openapi({ description: 'City, town or village id. Find it with `GET /v1/localities?q=kumasi`.' }),
  neighbourhood: z
    .string()
    .regex(/^gh_lc_[0-9a-z]{12}$/)
    .optional()
    .openapi({ description: 'Neighbourhood id, e.g. East Legon. Find it with `GET /v1/localities?q=`.' }),
  digital_address: z
    .string()
    .trim()
    .regex(/^[A-Za-z][A-Za-z0-9]-?\d{3,5}-?\d{4}$/, 'expected a GhanaPostGPS address like GA-183-8164')
    .optional()
    .openapi({
      description: 'GhanaPostGPS address, with or without dashes: the place recorded at it.',
      example: 'GA-183-8164',
    }),
  min_confidence: z.coerce
    .number()
    .min(0)
    .max(1)
    .optional()
    .openapi({ description: 'Only places with at least this confidence (0–1).' }),
  has_image: z.coerce.boolean().optional().openapi({ description: 'Only places that have a photo (`has_image=true`).' }),
  include_unverified: IncludeUnverified,
  updated_since: z.iso
    .datetime()
    .optional()
    .openapi({ description: 'Only places changed since this time (ISO 8601). For keeping a copy in sync.' }),
  limit: z.coerce.number().int().min(1).max(100).default(20).openapi({ description: 'Results per page (max 100).' }),
  cursor: z.string().optional().openapi({ description: 'The `next_cursor` from the previous page. Not used with `near` or `q`.' }),
};

export const ListPlacesQuery = z.object({ category: CategoryParam.optional(), ...commonQuery });

export const PlaceIdParam = z.object({
  id: z
    .string()
    .regex(/^gh_pl_[0-9a-z]{12}$/)
    .openapi({ example: 'gh_pl_ne83r7z9s2kq' }),
});

export const PlaceDetailQuery = z.object({ include_unverified: IncludeUnverified });

const examplePlace = {
  id: 'gh_pl_ne83r7z9s2kq',
  name: 'Fidelity Bank ATM',
  display_name: 'Fidelity Bank ATM',
  alt_names: [],
  category: 'finance.atm',
  location: { lat: 5.546559, lng: -0.2154766 },
  area: {
    region: { id: 'GH-AA', name: 'Greater Accra' },
    district: { id: 'gh_ds_q6cpjs91ehrn', name: 'Accra Metropolitan District', type: 'metropolitan' },
    locality: { id: 'gh_lc_kmt11z8kscbq', name: 'Accra', type: 'city' },
    neighbourhood: { id: 'gh_lc_ckha142sg6zk', name: 'Korle Dudor' },
  },
  address: 'Korle Dudor, Accra, Greater Accra',
  digital_address: null,
  plus_code: '6CQXGQWM+JR',
  directions_url: 'https://www.google.com/maps/dir/?api=1&destination=5.546559,-0.2154766',
  attributes: { brand: 'Fidelity Bank', operator: 'Fidelity Bank' },
  image: null,
  status: 'active',
  verification: 'unverified',
  confidence: 0.6,
  last_verified_at: null,
  updated_at: '2026-12-21T14:23:12.094Z',
  distance_m: 456,
};

export const PlaceSchema = z
  .object({
    id: z.string().openapi({ description: 'Stable id. Never changes.' }),
    name: z.string(),
    display_name: z.string().openapi({
      description:
        'The name to show people. Usually the same as `name`; a church branch named only after its denomination gets its area added, e.g. "ICGC, Osu".',
    }),
    alt_names: z.array(z.string()).openapi({
      description: 'Other names sources use for this place, e.g. "Korle-Bu Teaching Hospital". Searched by `q`.',
    }),
    category: z.string().openapi({ description: 'See `GET /v1/categories`.' }),
    location: z.object({ lat: z.number(), lng: z.number() }),
    area: z
      .object({
        region: RegionRef.nullable(),
        district: DistrictRef.nullable(),
        locality: LocalityRef.nullable().openapi({ description: 'Nearest city, town or village.' }),
        neighbourhood: z
          .object({ id: z.string(), name: z.string() })
          .nullable()
          .openapi({ description: 'Nearest neighbourhood, for places in cities and large towns.' }),
      })
      .openapi('PlaceArea'),
    address: z.string().nullable().openapi({
      description:
        'A line to show people: street where mapped, then neighbourhood, town or district, and region. Made from the nearest named areas, so it is a guide, not an official postal address.',
    }),
    digital_address: z.string().nullable().openapi({
      description:
        'GhanaPostGPS address (GA-183-8164), where OpenStreetMap mappers or contributors recorded it. Null otherwise: GhanaPostGPS has no open dataset, so we can’t look one up for every place.',
    }),
    plus_code: z.string().openapi({
      description:
        'Open Location Code for the pin, accurate to about 14 m. Works in Google Maps search, offline and without a licence.',
    }),
    directions_url: z.string().openapi({ description: 'Opens directions to the pin in Google Maps.' }),
    attributes: z.record(z.string(), z.unknown()).openapi({
      description: 'Category-specific details: `denomination`, `brand`, `operator`, `opening_hours`, `street`, `house_number`…',
    }),
    image: z
      .object({
        url: z.string().openapi({ description: 'Link to the photo.' }),
        source: z.enum(['wikimedia', 'wikidata', 'osm', 'mapillary']),
        license: z.string().nullable().openapi({ description: 'e.g. "CC BY-SA 4.0". Null if unknown.' }),
        attribution: z.string().nullable().openapi({ description: 'Credit to show next to the photo.' }),
      })
      .nullable()
      .openapi({
        description:
          'A representative photo from an open-licensed source, or null. Always show the attribution and respect the licence.',
      }),
    status: z.enum(['active', 'possibly_closed', 'closed']),
    verification: z.enum(['unverified', 'corroborated', 'field_verified', 'official']).openapi({
      description:
        '`unverified`: one source. `corroborated`: 2+ sources agree. `field_verified`: someone visited. `official`: on a regulator list.',
    }),
    confidence: z.number().openapi({ description: 'How sure we are this place exists here (0–1).' }),
    last_verified_at: z.string().nullable(),
    updated_at: z.string(),
    distance_m: z.number().nullable().openapi({ description: 'Metres from `near`; null without it.' }),
  })
  .openapi('Place', { example: examplePlace });

export const PlaceSourceSchema = z
  .object({
    source: z.string().openapi({ example: 'osm' }),
    source_id: z.string().openapi({ example: 'node/13144525310' }),
    license: z.string().openapi({ example: 'ODbL-1.0' }),
    url: z.string().nullable(),
    fetched_at: z.string(),
  })
  .openapi('PlaceSource');

export const PlaceDetailSchema = PlaceSchema.extend({
  sources: z.array(PlaceSourceSchema).openapi({ description: 'Where this place’s data came from.' }),
}).openapi('PlaceDetail');

export const PlaceListSchema = z
  .object({
    data: z.array(PlaceSchema),
    next_cursor: z.string().nullable().openapi({ description: 'Pass as `cursor` to get the next page.' }),
  })
  .openapi('PlaceList');
