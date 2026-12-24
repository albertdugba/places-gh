import { adminAreas, geoPoint, localities, placeSources, places } from '@placesgh/db';
import { and, asc, desc, eq, gt, type SQL, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '../../lib/db';
import { filterConditions, type PlaceFilters, publishedLocationCondition } from './filters';
import { district, locality, nameSearch, nameSimilarity, neighbourhood } from './name-search';

export type { PlaceFilters } from './filters';

export type Near = { lat: number; lng: number; radius: number };

export type FindOptions = {
  near?: Near;
  q?: string;
  afterId?: string;
  limit: number;
};

const region = alias(adminAreas, 'region');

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

const selectMatching = (point: SQL | undefined, conditions: SQL[]) =>
  selectPlaces(point).where(and(...conditions));

type PlaceQuery = ReturnType<typeof selectMatching>;

export type PlaceRow = Awaited<ReturnType<typeof findPlaces>>[number];

function closestFirst(query: PlaceQuery, point: SQL, limit: number) {
  return query.orderBy(sql`${places.location} <-> ${point}`, asc(places.id)).limit(limit);
}

function bestMatchFirst(query: PlaceQuery, q: string, areaHit: SQL | undefined, limit: number) {
  return query
    .orderBy(
      ...(areaHit ? [desc(sql`(${areaHit})`)] : []),
      desc(nameSimilarity(q)),
      asc(places.name),
      asc(places.id),
    )
    .limit(limit);
}

function byId(query: PlaceQuery, limit: number) {
  return query.orderBy(asc(places.id)).limit(limit);
}

// The one query behind every list endpoint: closest first with near, best
// match first with q, otherwise stable id order for paging with afterId.
export function findPlaces(filters: PlaceFilters, options: FindOptions) {
  const conditions = filterConditions(filters);
  const point = options.near ? geoPoint(options.near.lng, options.near.lat) : undefined;
  const search = options.q ? nameSearch(options.q) : undefined;

  if (options.near && point)
    conditions.push(sql`ST_DWithin(${places.location}, ${point}, ${options.near.radius})`);
  if (search) conditions.push(search.condition);
  if (!options.near && !options.q && options.afterId) conditions.push(gt(places.id, options.afterId));

  const query = selectMatching(point, conditions);

  if (point) return closestFirst(query, point, options.limit);
  if (options.q) return bestMatchFirst(query, options.q, search?.areaHit, options.limit);

  return byId(query, options.limit);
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
