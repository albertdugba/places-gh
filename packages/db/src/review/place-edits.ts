// Changes a reviewer makes by hand, shared by the review tools.
import { sql } from 'drizzle-orm';
import { nearestLocalityId, nearestNeighbourhoodId } from '../areas';
import type { Tx } from './tx';

// The same rules every import uses.
export async function assignAreas(tx: Tx, placeId: string) {
  await tx.execute(sql`
    UPDATE places p SET district_id = d.id, region_id = d.parent_id
    FROM admin_areas d
    WHERE p.id = ${placeId} AND d.level = 'district' AND d.valid_to IS NULL
      AND ST_Covers(d.boundary::geometry, p.location::geometry)`);

  await tx.execute(sql`
    UPDATE places p SET locality_id = ${nearestLocalityId(sql`p.location`)},
      neighbourhood_id = ${nearestNeighbourhoodId(sql`p.location`)}
    WHERE p.id = ${placeId}`);
}

// One place listed twice: the kept one takes the other's names, attributes,
// address and sources, and everything that pointed at it.
export async function mergePlaces(tx: Tx, keep: string, drop: string) {
  await tx.execute(sql`
    UPDATE places k SET
      alt_names = (SELECT coalesce(array_agg(DISTINCT n), '{}') FROM unnest(k.alt_names || d.alt_names || ARRAY[d.name]) n WHERE n <> k.name),
      attributes = d.attributes || k.attributes,
      digital_address = coalesce(k.digital_address, d.digital_address),
      confidence = greatest(k.confidence, d.confidence),
      updated_at = now()
    FROM places d WHERE k.id = ${keep} AND d.id = ${drop}`);

  await tx.execute(sql`UPDATE place_sources SET place_id = ${keep} WHERE place_id = ${drop}`);
  await tx.execute(sql`UPDATE place_suggestions SET place_id = ${keep} WHERE place_id = ${drop}`);
  await tx.execute(sql`UPDATE place_reports SET place_id = ${keep} WHERE place_id = ${drop}`);
  await tx.execute(sql`DELETE FROM places WHERE id = ${drop}`);
}
