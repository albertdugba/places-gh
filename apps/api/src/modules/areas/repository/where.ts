import { adminAreas, geoPoint, localities, nearestLocalityId, nearestNeighbourhoodId } from '@placesgh/db';
import { and, eq, isNull, type SQL, sql } from 'drizzle-orm';
import { db } from '../../../lib/db';
import { region } from './aliases';

const covers = (point: SQL) => sql`ST_Covers(${adminAreas.boundary}::geometry, ${point}::geometry)`;

async function districtAt(point: SQL) {
  const [row] = await db
    .select({
      id: adminAreas.id,
      name: adminAreas.name,
      type: adminAreas.assemblyType,
      regionId: region.id,
      regionName: region.name,
    })
    .from(adminAreas)
    .leftJoin(region, eq(region.id, adminAreas.parentId))
    .where(and(eq(adminAreas.level, 'district'), isNull(adminAreas.validTo), covers(point)))
    .limit(1);

  return row ?? null;
}

// For points outside every district polygon, such as on the coastline.
async function regionAt(point: SQL) {
  const [row] = await db
    .select({ id: adminAreas.id, name: adminAreas.name })
    .from(adminAreas)
    .where(and(eq(adminAreas.level, 'region'), covers(point)))
    .limit(1);

  return row ?? null;
}

type DistrictAt = Awaited<ReturnType<typeof districtAt>>;

async function regionFor(district: DistrictAt, point: SQL) {
  if (!district) return regionAt(point);

  return district.regionId ? { id: district.regionId, name: district.regionName! } : null;
}

async function localityById(idSql: SQL, point: SQL) {
  const [row] = await db
    .select({
      id: localities.id,
      name: localities.name,
      type: localities.type,
      distance: sql<number>`ST_Distance(${localities.location}, ${point})`,
    })
    .from(localities)
    .where(eq(localities.id, idSql));

  return row ?? null;
}

export async function whereIs(lat: number, lng: number) {
  const point = geoPoint(lng, lat);
  const district = await districtAt(point);
  const regionRow = await regionFor(district, point);

  const [locality, neighbourhood] = await Promise.all([
    localityById(nearestLocalityId(point), point),
    localityById(nearestNeighbourhoodId(point), point),
  ]);

  return { district, region: regionRow, locality, neighbourhood };
}
