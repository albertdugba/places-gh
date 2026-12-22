import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import { geographyMultiPolygon, geographyPoint } from './types';

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const adminLevel = pgEnum('admin_level', ['region', 'district', 'sub_district']);

export const assemblyType = pgEnum('assembly_type', ['metropolitan', 'municipal', 'district']);

export const localityType = pgEnum('locality_type', [
  'city',
  'town',
  'village',
  'hamlet',
  'suburb',
  'neighbourhood',
  'quarter',
]);

export const placeStatus = pgEnum('place_status', ['active', 'possibly_closed', 'closed']);

export const verificationLevel = pgEnum('verification_level', [
  'unverified',
  'corroborated',
  'field_verified',
  'official',
]);

export const reportIssue = pgEnum('report_issue', [
  'closed',
  'wrong_location',
  'wrong_name',
  'wrong_category',
  'duplicate',
  'other',
]);

export const reviewStatus = pgEnum('review_status', ['pending', 'accepted', 'rejected']);

// Districts are split and merged over time, so old rows are retired with valid_to, never deleted.
export const adminAreas = pgTable(
  'admin_areas',
  {
    id: text('id').primaryKey(),
    level: adminLevel('level').notNull(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    assemblyType: assemblyType('assembly_type'),
    capital: text('capital'),
    parentId: text('parent_id').references((): AnyPgColumn => adminAreas.id),
    wikidataId: text('wikidata_id').unique(),
    osmId: text('osm_id'),
    boundary: geographyMultiPolygon('boundary'),
    validFrom: date('valid_from'),
    validTo: date('valid_to'),
    ...timestamps,
  },
  (t) => [
    index('admin_areas_boundary_gist').using('gist', t.boundary),
    index('admin_areas_boundary_geom_gist').using('gist', sql`(boundary::geometry)`),
    index('admin_areas_level_parent_idx').on(t.level, t.parentId),
  ],
);

export const localities = pgTable(
  'localities',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    type: localityType('type').notNull(),
    location: geographyPoint('location').notNull(),
    population: integer('population'),
    regionId: text('region_id').references(() => adminAreas.id),
    districtId: text('district_id').references(() => adminAreas.id),
    parentId: text('parent_id').references((): AnyPgColumn => localities.id),
    osmId: text('osm_id').unique(),
    ...timestamps,
  },
  (t) => [
    index('localities_location_gist').using('gist', t.location),
    index('localities_name_trgm').using('gin', t.name.op('gin_trgm_ops')),
    index('localities_district_type_idx').on(t.districtId, t.type),
  ],
);

export const places = pgTable(
  'places',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    altNames: text('alt_names').array().notNull().default(sql`'{}'::text[]`),
    category: text('category').notNull(),
    location: geographyPoint('location').notNull(),
    regionId: text('region_id').references(() => adminAreas.id),
    districtId: text('district_id').references(() => adminAreas.id),
    localityId: text('locality_id').references(() => localities.id),
    neighbourhoodId: text('neighbourhood_id').references(() => localities.id),
    digitalAddress: text('digital_address'),
    attributes: jsonb('attributes').$type<Record<string, unknown>>().notNull().default({}),
    status: placeStatus('status').notNull().default('active'),
    verification: verificationLevel('verification').notNull().default('unverified'),
    confidence: real('confidence').notNull().default(0.5),
    lastVerifiedAt: timestamp('last_verified_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index('places_location_gist').using('gist', t.location),
    index('places_name_trgm').using('gin', t.name.op('gin_trgm_ops')),
    index('places_category_region_idx').on(t.category, t.regionId),
    index('places_district_idx').on(t.districtId),
    index('places_locality_idx').on(t.localityId),
    index('places_neighbourhood_idx').on(t.neighbourhoodId),
    index('places_updated_at_idx').on(t.updatedAt),
  ],
);

export const placeSources = pgTable(
  'place_sources',
  {
    source: text('source').notNull(),
    sourceId: text('source_id').notNull(),
    placeId: text('place_id')
      .notNull()
      .references(() => places.id, { onDelete: 'cascade' }),
    license: text('license').notNull(),
    url: text('url'),
    raw: jsonb('raw'),
    fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.source, t.sourceId] }), index('place_sources_place_idx').on(t.placeId)],
);

export const placeReports = pgTable(
  'place_reports',
  {
    id: text('id').primaryKey(),
    placeId: text('place_id')
      .notNull()
      .references(() => places.id, { onDelete: 'cascade' }),
    issue: reportIssue('issue').notNull(),
    note: text('note'),
    status: reviewStatus('status').notNull().default('pending'),
    ...timestamps,
  },
  (t) => [index('place_reports_status_idx').on(t.status)],
);

// No basis for copying from Google, Yandex or Apple maps: their terms forbid it.
export const suggestionBasis = pgEnum('suggestion_basis', ['works_there', 'visited', 'local_knowledge']);

export const placeSuggestions = pgTable(
  'place_suggestions',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    category: text('category').notNull(),
    location: geographyPoint('location').notNull(),
    digitalAddress: text('digital_address'),
    basis: suggestionBasis('basis').notNull(),
    note: text('note'),
    contributorName: text('contributor_name'),
    clientHash: text('client_hash').notNull(),
    status: reviewStatus('status').notNull().default('pending'),
    reviewNote: text('review_note'),
    placeId: text('place_id').references(() => places.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (t) => [
    index('place_suggestions_status_idx').on(t.status, t.createdAt),
    index('place_suggestions_client_idx').on(t.clientHash, t.createdAt),
    index('place_suggestions_location_gist').using('gist', t.location),
  ],
);

export const ingestRuns = pgTable('ingest_runs', {
  id: text('id').primaryKey(),
  source: text('source').notNull(),
  status: text('status').notNull(),
  added: integer('added').notNull().default(0),
  updated: integer('updated').notNull().default(0),
  unchanged: integer('unchanged').notNull().default(0),
  rejected: integer('rejected').notNull().default(0),
  error: text('error'),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp('finished_at', { withTimezone: true }),
});

export type Place = typeof places.$inferSelect;
export type NewPlace = typeof places.$inferInsert;
export type AdminArea = typeof adminAreas.$inferSelect;
export type Locality = typeof localities.$inferSelect;
export type PlaceSource = typeof placeSources.$inferSelect;
export type PlaceSuggestion = typeof placeSuggestions.$inferSelect;
