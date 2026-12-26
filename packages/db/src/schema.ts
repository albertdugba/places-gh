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
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { geographyMultiPolygon, geographyPoint } from './types';

export * from './auth-schema';

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const adminLevel = pgEnum('admin_level', ['region', 'district', 'sub_district']);

export const assemblyType = pgEnum('assembly_type', ['metropolitan', 'municipal', 'district']);

export const localityType = pgEnum('locality_type', ['city', 'town', 'village', 'hamlet', 'suburb', 'neighbourhood', 'quarter']);

export const placeStatus = pgEnum('place_status', ['active', 'possibly_closed', 'closed']);

export const verificationLevel = pgEnum('verification_level', ['unverified', 'corroborated', 'field_verified', 'official']);

export const reportIssue = pgEnum('report_issue', ['closed', 'wrong_location', 'wrong_name', 'wrong_category', 'duplicate', 'other']);

export const LOCKABLE_FIELDS = ['name', 'category', 'location', 'status'] as const;
export type LockableField = (typeof LOCKABLE_FIELDS)[number];

// The place_sources row an accepted report leaves behind. It records the fix;
// it does not vouch for the place the way a second dataset would.
export const CORRECTION_SOURCE = 'correction';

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

// A single representative photo for a place, stored as a reference (URL + licence
// + attribution), never the bytes. Only open-licensed sources: Wikimedia Commons,
// Wikidata (P18), the OSM `image` tag, and Mapillary (CC-BY-SA).
export type PlaceImage = {
  url: string;
  source: 'wikimedia' | 'wikidata' | 'osm' | 'mapillary';
  license: string | null;
  attribution: string | null;
  // Where it came from, so a correction can trace or clear it: a Commons file
  // title, a Wikidata QID, or a Mapillary image id.
  ref?: string;
};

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
    image: jsonb('image').$type<PlaceImage>(),
    status: placeStatus('status').notNull().default('active'),
    verification: verificationLevel('verification').notNull().default('unverified'),
    confidence: real('confidence').notNull().default(0.5),
    // Fields a reviewed correction set by hand: imports leave them alone.
    lockedFields: text('locked_fields').array().$type<LockableField[]>().notNull().default(sql`'{}'::text[]`),
    lastVerifiedAt: timestamp('last_verified_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index('places_location_gist').using('gist', t.location),
    index('places_name_trgm').using('gin', t.name.op('gin_trgm_ops')),
    index('places_category_idx').on(t.category.op('text_pattern_ops'), t.regionId),
    index('places_alt_names_idx').on(t.id).where(sql`${t.altNames} <> '{}'`),
    index('places_denomination_idx')
      .on(sql`(${t.attributes}->>'denomination')`)
      .where(sql`${t.attributes}->>'denomination' IS NOT NULL`),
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
  (t) => [primaryKey({ columns: [t.source, t.sourceId] }), index('place_sources_place_source_idx').on(t.placeId, t.source)],
);

// Someone says a place is wrong. The fix they propose is applied only once a
// maintainer accepts it. Never published: snapshots leave this table out.
export const placeReports = pgTable(
  'place_reports',
  {
    id: text('id').primaryKey(),
    placeId: text('place_id')
      .notNull()
      .references(() => places.id, { onDelete: 'cascade' }),
    issue: reportIssue('issue').notNull(),
    proposedName: text('proposed_name'),
    proposedCategory: text('proposed_category'),
    proposedLocation: geographyPoint('proposed_location'),
    note: text('note'),
    clientHash: text('client_hash').notNull(),
    status: reviewStatus('status').notNull().default('pending'),
    reviewNote: text('review_note'),
    // The GitHub issue it was posted as, for review.
    githubIssue: integer('github_issue'),
    ...timestamps,
  },
  (t) => [
    index('place_reports_status_idx').on(t.status),
    uniqueIndex('place_reports_github_issue_idx').on(t.githubIssue),
    index('place_reports_client_idx').on(t.clientHash, t.createdAt),
    index('place_reports_place_idx').on(t.placeId),
  ],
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
    githubIssue: integer('github_issue'),
    ...timestamps,
  },
  (t) => [
    index('place_suggestions_status_idx').on(t.status, t.createdAt),
    uniqueIndex('place_suggestions_github_issue_idx').on(t.githubIssue),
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
export type PlaceReport = typeof placeReports.$inferSelect;
