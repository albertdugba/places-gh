import { adminAreas } from '@placesgh/db';
import { and, eq, isNull, or } from 'drizzle-orm';
import { db } from '../../../lib/db';

export type AreaLevel = 'region' | 'district';

// Region ids are ISO codes, so "gh-aa" finds GH-AA.
const normalizeId = (key: string) => (key.toUpperCase().startsWith('GH-') ? key.toUpperCase() : key);

export async function resolveArea(level: AreaLevel, key: string) {
  const [row] = await db
    .select({ id: adminAreas.id })
    .from(adminAreas)
    .where(
      and(
        eq(adminAreas.level, level),
        isNull(adminAreas.validTo),
        or(eq(adminAreas.id, normalizeId(key)), eq(adminAreas.slug, key)),
      ),
    );

  return row?.id;
}
