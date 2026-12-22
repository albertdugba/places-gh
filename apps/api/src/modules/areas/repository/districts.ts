import { adminAreas } from '@placesgh/db';
import { and, asc, eq, isNull, type SQL, sql } from 'drizzle-orm';
import { db } from '../../../lib/db';
import { containsPattern } from '../../../lib/like';
import { region } from './aliases';

export type AssemblyType = 'metropolitan' | 'municipal' | 'district';

export type DistrictFilters = {
  regionId?: string;
  type?: AssemblyType;
  q?: string;
  withBoundary: boolean;
};

// Simplified to about 100 m so responses stay small; enough for maps.
const simplifiedBoundary = sql<
  string | null
>`ST_AsGeoJSON(ST_SimplifyPreserveTopology(${adminAreas.boundary}::geometry, 0.001), 5)`;

const districtColumns = (withBoundary: boolean) => ({
  id: adminAreas.id,
  name: adminAreas.name,
  slug: adminAreas.slug,
  type: adminAreas.assemblyType,
  capital: adminAreas.capital,
  regionId: region.id,
  regionName: region.name,
  validFrom: adminAreas.validFrom,
  validTo: adminAreas.validTo,
  boundary: withBoundary ? simplifiedBoundary : sql<null>`null`,
});

const selectDistricts = (withBoundary: boolean) =>
  db
    .select(districtColumns(withBoundary))
    .from(adminAreas)
    .leftJoin(region, eq(region.id, adminAreas.parentId));

function districtConditions(filters: DistrictFilters): SQL[] {
  const conditions: SQL[] = [eq(adminAreas.level, 'district'), isNull(adminAreas.validTo)];

  if (filters.regionId) conditions.push(eq(adminAreas.parentId, filters.regionId));
  if (filters.type) conditions.push(eq(adminAreas.assemblyType, filters.type));
  if (filters.q) conditions.push(sql`${adminAreas.name} ILIKE ${containsPattern(filters.q)}`);

  return conditions;
}

export function listDistricts(filters: DistrictFilters) {
  return selectDistricts(filters.withBoundary)
    .where(and(...districtConditions(filters)))
    .orderBy(asc(adminAreas.name));
}

export async function getDistrict(id: string, withBoundary: boolean) {
  const [row] = await selectDistricts(withBoundary).where(
    and(eq(adminAreas.id, id), eq(adminAreas.level, 'district')),
  );

  return row;
}
