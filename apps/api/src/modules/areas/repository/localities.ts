import { localities } from '@placesgh/db';
import { and, asc, desc, eq, gt, or, type SQL, sql } from 'drizzle-orm';
import { db } from '../../../lib/db';
import { containsPattern } from '../../../lib/like';
import { district, parent, region } from './aliases';

export type LocalityType = (typeof localities.type.enumValues)[number];

export type LocalityFilters = {
  q?: string;
  type?: LocalityType;
  regionId?: string;
  districtId?: string;
};

const localityColumns = {
  id: localities.id,
  name: localities.name,
  type: localities.type,
  lat: sql<number>`ST_Y(${localities.location}::geometry)`,
  lng: sql<number>`ST_X(${localities.location}::geometry)`,
  population: localities.population,
  regionId: region.id,
  regionName: region.name,
  districtId: district.id,
  districtName: district.name,
  districtType: district.assemblyType,
  parentId: parent.id,
  parentName: parent.name,
};

const selectLocalities = () =>
  db
    .select(localityColumns)
    .from(localities)
    .leftJoin(region, eq(region.id, localities.regionId))
    .leftJoin(district, eq(district.id, localities.districtId))
    .leftJoin(parent, eq(parent.id, localities.parentId));

function localityConditions(filters: LocalityFilters): SQL[] {
  const conditions: SQL[] = [];

  if (filters.type) conditions.push(eq(localities.type, filters.type));
  if (filters.regionId) conditions.push(eq(localities.regionId, filters.regionId));
  if (filters.districtId) conditions.push(eq(localities.districtId, filters.districtId));

  return conditions;
}

const nameMatches = (q: string) =>
  or(sql`${localities.name} ILIKE ${containsPattern(q)}`, sql`${localities.name} % ${q}`)!;

// Best match first; bigger places win ties, so Kumasi the city beats a Kumasi village.
function searchLocalities(conditions: SQL[], q: string, limit: number) {
  return selectLocalities()
    .where(and(...conditions, nameMatches(q)))
    .orderBy(desc(sql`similarity(${localities.name}, ${q})`), sql`${localities.population} DESC NULLS LAST`)
    .limit(limit);
}

function pageLocalities(conditions: SQL[], afterId: string | undefined, limit: number) {
  const pageConditions = afterId ? [...conditions, gt(localities.id, afterId)] : conditions;

  return selectLocalities()
    .where(and(...pageConditions))
    .orderBy(asc(localities.id))
    .limit(limit);
}

export function listLocalities(filters: LocalityFilters, afterId: string | undefined, limit: number) {
  const conditions = localityConditions(filters);

  return filters.q
    ? searchLocalities(conditions, filters.q, limit)
    : pageLocalities(conditions, afterId, limit);
}

export async function getLocality(id: string) {
  const [row] = await selectLocalities().where(eq(localities.id, id));

  return row;
}
