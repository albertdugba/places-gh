import { sql } from 'drizzle-orm';
import { db } from './db';

type SourceCount = { id: string; places: number };

type RegionCount = SourceCount & { name: string };

export const published = sql`p.status = 'active' AND p.region_id IS NOT NULL AND NOT (
  p.verification = 'unverified'
  AND EXISTS (SELECT 1 FROM place_sources s WHERE s.place_id = p.id AND s.source = 'overture')
  AND NOT EXISTS (SELECT 1 FROM place_sources s WHERE s.place_id = p.id AND s.source <> 'overture'))`;

async function countPlaces() {
  const [row] = await db.execute<{ places: number }>(sql`SELECT count(*)::int AS places FROM places p WHERE ${published}`);

  return row!.places;
}

function countBySource() {
  return db.execute<SourceCount>(sql`
    SELECT s.source AS id, count(DISTINCT p.id)::int AS places
    FROM places p JOIN place_sources s ON s.place_id = p.id WHERE ${published} GROUP BY 1 ORDER BY 2 DESC`);
}

function countByRegion() {
  return db.execute<RegionCount>(sql`
    SELECT r.id, r.name, count(p.id)::int AS places
    FROM admin_areas r JOIN places p ON p.region_id = r.id
    WHERE r.level = 'region' AND ${published} GROUP BY 1, 2 ORDER BY 3 DESC`);
}

export async function buildCoverage() {
  return {
    generated_at: new Date().toISOString(),
    total: await countPlaces(),
    regions: [...(await countByRegion())],
    sources: [...(await countBySource())],
  };
}
