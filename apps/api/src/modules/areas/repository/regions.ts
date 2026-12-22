import { adminAreas } from '@placesgh/db';
import { asc, eq, sql } from 'drizzle-orm';
import { db } from '../../../lib/db';

const currentDistrictCount = sql<number>`(SELECT count(*)::int FROM admin_areas d
        WHERE d.parent_id = admin_areas.id AND d.valid_to IS NULL)`;

export function listRegions() {
  return db
    .select({
      id: adminAreas.id,
      name: adminAreas.name,
      slug: adminAreas.slug,
      capital: adminAreas.capital,
      districtCount: currentDistrictCount,
    })
    .from(adminAreas)
    .where(eq(adminAreas.level, 'region'))
    .orderBy(asc(adminAreas.name));
}
