// Safe to re-run: each step only changes rows that are wrong.
import { type Db, nearestLocalityId, nearestNeighbourhoodId } from '@placesgh/db';
import { sql } from 'drizzle-orm';
import type { TaskResult } from '../task';

async function assignDistricts(db: Db) {
  await db.execute(sql`
    UPDATE places p SET district_id = d.id, region_id = d.parent_id
    FROM admin_areas d
    WHERE d.level = 'district' AND d.valid_to IS NULL
      AND ST_Covers(d.boundary::geometry, p.location::geometry)
      AND (p.district_id IS DISTINCT FROM d.id OR p.region_id IS DISTINCT FROM d.parent_id)`);
}

// For points outside every district polygon, such as on the coastline.
async function assignRegionsWithoutDistrict(db: Db) {
  await db.execute(sql`
    UPDATE places p SET region_id = r.id
    FROM admin_areas r
    WHERE p.district_id IS NULL AND r.level = 'region'
      AND ST_Covers(r.boundary::geometry, p.location::geometry)
      AND p.region_id IS DISTINCT FROM r.id`);
}

async function assignLocalities(db: Db) {
  await db.execute(sql`
    UPDATE places p SET locality_id = sub.locality_id, neighbourhood_id = sub.neighbourhood_id
    FROM (
      SELECT p2.id,
             ${nearestLocalityId(sql`p2.location`)} AS locality_id,
             ${nearestNeighbourhoodId(sql`p2.location`)} AS neighbourhood_id
      FROM places p2
    ) sub
    WHERE p.id = sub.id
      AND (p.locality_id IS DISTINCT FROM sub.locality_id
        OR p.neighbourhood_id IS DISTINCT FROM sub.neighbourhood_id)`);
}

async function countAssigned(db: Db): Promise<TaskResult> {
  const [counts] = await db.execute<Record<string, number>>(sql`
    SELECT count(*)::int AS places,
           count(region_id)::int AS with_region,
           count(district_id)::int AS with_district,
           count(locality_id)::int AS with_locality,
           count(neighbourhood_id)::int AS with_neighbourhood
    FROM places`);

  return counts ?? {};
}

export async function assignAreas(db: Db): Promise<TaskResult> {
  await assignDistricts(db);
  await assignRegionsWithoutDistrict(db);
  await assignLocalities(db);

  return countAssigned(db);
}
