// A place this source stopped listing is hidden as possibly_closed, and comes
// back if the source lists it again. Only places no other source vouches for,
// and only in the categories this run covered, since several importers share
// the 'osm' source id.
import { CORRECTION_SOURCE, type Db } from '@placesgh/db';
import { sql } from 'drizzle-orm';
import type { Source } from './define-source';

// A run that saw far fewer records than we hold was probably cut short.
const MIN_SHARE_SEEN = 0.8;

// Lists are sent as one comma-joined parameter; drizzle would otherwise expand
// an array into one parameter per item. Ids and categories never hold commas.
const asTextArray = (values: string[]) => sql`string_to_array(${values.join(',')}, ',')`;

async function countActivePlaces(db: Db, source: Source, categories: string[]): Promise<number> {
  const [row] = await db.execute<{ n: number }>(sql`
    SELECT count(*)::int AS n FROM place_sources s JOIN places p ON p.id = s.place_id
    WHERE s.source = ${source.id} AND p.category = ANY(${asTextArray(categories)}) AND p.status = 'active'`);

  return row?.n ?? 0;
}

async function markUnseenPlaces(
  db: Db,
  source: Source,
  seenIds: string[],
  categories: string[],
): Promise<number> {
  const flagged = await db.execute<{ id: string }>(sql`
    UPDATE places p SET status = 'possibly_closed', updated_at = now()
    WHERE p.status = 'active' AND p.category = ANY(${asTextArray(categories)})
      AND EXISTS (SELECT 1 FROM place_sources s WHERE s.place_id = p.id AND s.source = ${source.id})
      AND NOT EXISTS (
        SELECT 1 FROM place_sources s
        WHERE s.place_id = p.id AND s.source = ${source.id} AND s.source_id = ANY(${asTextArray(seenIds)}))
      AND NOT EXISTS (
        SELECT 1 FROM place_sources o
        WHERE o.place_id = p.id AND o.source <> ${source.id} AND o.source <> ${CORRECTION_SOURCE})
    RETURNING p.id`);

  return flagged.length;
}

export async function flagMissingPlaces(
  db: Db,
  source: Source,
  seenIds: string[],
  categories: string[],
): Promise<number> {
  if (!categories.length) return 0;

  const held = await countActivePlaces(db, source, categories);

  if (seenIds.length < MIN_SHARE_SEEN * held) {
    console.warn(`  only ${seenIds.length} records for ${held} held: not flagging missing places`);
    return 0;
  }

  return markUnseenPlaces(db, source, seenIds, categories);
}
