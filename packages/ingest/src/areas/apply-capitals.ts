// Fills in district capitals without re-fetching boundaries, for a database
// imported before capitals existed. The boundary import sets them too.
//
//   pnpm --filter @placesgh/ingest capitals
import { createDb, type Db } from '@placesgh/db';
import { sql } from 'drizzle-orm';
import { DISTRICT_CAPITALS } from './district-capitals';

const UNIT_SEPARATOR = '\u001f';

// Lists go in as one string each; drizzle would expand an array into many parameters.
async function applyCapitals(db: Db): Promise<number> {
  const wikidataIds = Object.keys(DISTRICT_CAPITALS).join(',');
  const capitals = Object.values(DISTRICT_CAPITALS).join(UNIT_SEPARATOR);

  const rows = await db.execute<{ id: string }>(sql`
    UPDATE admin_areas a SET capital = c.capital
    FROM unnest(string_to_array(${wikidataIds}, ','), string_to_array(${capitals}, E'\\x1f')) AS c(wikidata_id, capital)
    WHERE a.level = 'district' AND a.wikidata_id = c.wikidata_id
      AND a.capital IS DISTINCT FROM c.capital
    RETURNING a.id`);

  return rows.length;
}

async function countDistrictsWithoutCapital(db: Db): Promise<number> {
  const [row] = await db.execute<{ n: number }>(sql`
    SELECT count(*)::int AS n FROM admin_areas
    WHERE level = 'district' AND valid_to IS NULL AND capital IS NULL`);

  return row?.n ?? 0;
}

const { db, close } = createDb(process.env.DATABASE_URL!, { max: 1 });

const updated = await applyCapitals(db);
const missing = await countDistrictsWithoutCapital(db);
console.log(`capitals set on ${updated} districts; ${missing} current districts still without one`);

await close();
