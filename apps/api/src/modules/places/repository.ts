import { adminAreas, geoPoint, localities, placeSources, places } from '@placesgh/db';
import { and, asc, desc, eq, gt, type SQL, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '../../lib/db';
import { filterConditions, type PlaceFilters, publishedLocationCondition } from './filters';
import { type NameSearch, nameSearch } from './name-search';

export type { PlaceFilters } from './filters';

export type Near = { lat: number; lng: number; radius: number };

export type FindOptions = {
  near?: Near;
  q?: string;
  afterId?: string;
  limit: number;
};

const region = alias(adminAreas, 'region');
const district = alias(adminAreas, 'district');
const locality = alias(localities, 'locality');
const neighbourhood = alias(localities, 'neighbourhood');

const columns = {
  id: places.id,
  name: places.name,
  altNames: places.altNames,
  category: places.category,
  lat: sql<number>`ST_Y(${places.location}::geometry)`,
  lng: sql<number>`ST_X(${places.location}::geometry)`,
  regionId: places.regionId,
  regionName: region.name,
  districtId: places.districtId,
  districtName: district.name,
  districtType: district.assemblyType,
  localityId: places.localityId,
  localityName: locality.name,
  localityType: locality.type,
  neighbourhoodId: places.neighbourhoodId,
  neighbourhoodName: neighbourhood.name,
  digitalAddress: places.digitalAddress,
  attributes: places.attributes,
  image: places.image,
  status: places.status,
  verification: places.verification,
  confidence: places.confidence,
  lastVerifiedAt: places.lastVerifiedAt,
  updatedAt: places.updatedAt,
};

const distanceFrom = (point?: SQL) =>
  point ? sql<number | null>`ST_Distance(${places.location}, ${point})` : sql<number | null>`NULL::float8`;

const selectPlaces = (point?: SQL) =>
  db
    .select({ ...columns, distance: distanceFrom(point) })
    .from(places)
    .leftJoin(region, eq(region.id, places.regionId))
    .leftJoin(district, eq(district.id, places.districtId))
    .leftJoin(locality, eq(locality.id, places.localityId))
    .leftJoin(neighbourhood, eq(neighbourhood.id, places.neighbourhoodId));

export type PlaceRow = Awaited<ReturnType<typeof findPlaces>>[number];

type Rank = { value: SQL<number | null>; order: (value: SQL | SQL.Aliased) => SQL[] };

const unranked: Rank = { value: sql`NULL::float8`, order: () => [asc(places.id)] };

const closestFirst = (point: SQL): Rank => ({
  value: sql`${places.location} <-> ${point}`,
  order: (value) => [asc(value), asc(places.id)],
});

const bestMatchFirst = (value: SQL<number>): Rank => ({
  value,
  order: (rank) => [desc(rank), asc(places.name), asc(places.id)],
});

function rankOf(point: SQL | undefined, search: NameSearch | undefined): Rank {
  if (point) return closestFirst(point);

  return search ? bestMatchFirst(search.rank) : unranked;
}

function findConditions(filters: PlaceFilters, options: FindOptions, search: NameSearch | undefined): SQL[] {
  const { near, q, afterId } = options;
  const conditions = filterConditions(filters);

  if (near) conditions.push(sql`ST_DWithin(${places.location}, ${geoPoint(near.lng, near.lat)}, ${near.radius})`);
  if (search) conditions.push(search.condition);
  if (!near && !q && afterId) conditions.push(gt(places.id, afterId));

  return conditions;
}

/**
 * The one query behind every list endpoint: closest first with near, best match first with q, otherwise stable id
 * order for paging with afterId. The page is picked from places alone and area names are joined only to that page:
 * Postgres underestimates how many rows a radius matches, and joining first made wide searches time out.
 */
export function findPlaces(filters: PlaceFilters, options: FindOptions) {
  const point = options.near && geoPoint(options.near.lng, options.near.lat);
  const search = options.q ? nameSearch(options.q) : undefined;
  const rank = rankOf(point, search);

  const page = db
    .select({ id: places.id, rank: rank.value.as('rank') })
    .from(places)
    .where(and(...findConditions(filters, options, search)))
    .orderBy(...rank.order(rank.value))
    .limit(options.limit)
    .as('page');

  return selectPlaces(point)
    .innerJoin(page, eq(page.id, places.id))
    .orderBy(...rank.order(page.rank));
}

function findSources(placeId: string) {
  return db
    .select({
      source: placeSources.source,
      sourceId: placeSources.sourceId,
      license: placeSources.license,
      url: placeSources.url,
      fetchedAt: placeSources.fetchedAt,
    })
    .from(placeSources)
    .where(eq(placeSources.placeId, placeId));
}

export async function getPlace(id: string, includeUnverified = false) {
  const conditions = [eq(places.id, id)];

  if (!includeUnverified) conditions.push(publishedLocationCondition());

  const [place] = await selectPlaces().where(and(...conditions));
  if (!place) return undefined;

  return { ...place, sources: await findSources(id) };
}

export async function localityExists(id: string) {
  const rows = await db.select({ id: localities.id }).from(localities).where(eq(localities.id, id));

  return rows.length > 0;
}
