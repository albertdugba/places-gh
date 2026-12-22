import { sql } from 'drizzle-orm';
import { db } from '../../lib/db';

export async function countByCategory() {
  return db.execute<{ category: string; count: number }>(sql`
    SELECT category, count(*)::int AS count FROM places WHERE status = 'active' GROUP BY category`);
}

export async function countAreas() {
  const [row] = await db.execute<{
    regions: number;
    districts: number;
    localities: number;
    neighbourhoods: number;
    updated_at: Date | string | null;
  }>(sql`
    SELECT
      (SELECT count(*)::int FROM admin_areas WHERE level = 'region') AS regions,
      (SELECT count(*)::int FROM admin_areas WHERE level = 'district' AND valid_to IS NULL) AS districts,
      (SELECT count(*)::int FROM localities WHERE type IN ('city', 'town', 'village', 'hamlet')) AS localities,
      (SELECT count(*)::int FROM localities WHERE type IN ('suburb', 'neighbourhood', 'quarter')) AS neighbourhoods,
      (SELECT max(updated_at) FROM places) AS updated_at`);

  return row!;
}

export async function countByRegion() {
  return db.execute<{ id: string; name: string; places: number }>(sql`
    SELECT r.id, r.name, count(p.id)::int AS places
    FROM admin_areas r LEFT JOIN places p ON p.region_id = r.id AND p.status = 'active'
    WHERE r.level = 'region' GROUP BY r.id, r.name ORDER BY places DESC`);
}
