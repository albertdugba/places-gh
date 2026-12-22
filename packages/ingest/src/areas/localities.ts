import { type Db, localities, newLocalityId } from '@placesgh/db';
import { sql } from 'drizzle-orm';
import { coords, type OverpassElement, overpassGhana } from '../sources/overpass';
import type { TaskResult } from '../task';

const LOCALITY_TYPES = ['city', 'town', 'village', 'hamlet', 'suburb', 'neighbourhood', 'quarter'] as const;
const CHUNK_SIZE = 1000;

type LocalityType = (typeof LOCALITY_TYPES)[number];
type LocalityRow = typeof localities.$inferInsert;

const LOCALITY_TYPE_SET = new Set<string>(LOCALITY_TYPES);

const isLocalityType = (type: string | undefined): type is LocalityType => LOCALITY_TYPE_SET.has(type ?? '');

function parsePopulation(value: string | undefined): number | null {
  const population = Number.parseInt((value ?? '').replace(/[,\s]/g, ''), 10);

  return Number.isFinite(population) ? population : null;
}

function toLocalityRow(element: OverpassElement): LocalityRow | null {
  const location = coords(element);
  const type = element.tags?.place;
  const name = element.tags?.name?.trim();

  if (!location || !name || !isLocalityType(type)) return null;

  return {
    id: newLocalityId(),
    name,
    type,
    location,
    population: parsePopulation(element.tags?.population),
    osmId: `${element.type}/${element.id}`,
  };
}

// On conflict the existing row keeps its id, so ids stay stable across imports.
async function upsertLocalities(db: Db, rows: LocalityRow[]): Promise<number> {
  let written = 0;

  for (let start = 0; start < rows.length; start += CHUNK_SIZE) {
    const chunk = rows.slice(start, start + CHUNK_SIZE);

    await db
      .insert(localities)
      .values(chunk)
      .onConflictDoUpdate({
        target: localities.osmId,
        set: {
          name: sql`excluded.name`,
          type: sql`excluded.type`,
          location: sql`excluded.location`,
          population: sql`excluded.population`,
          updatedAt: sql`now()`,
        },
      });

    written += chunk.length;
  }

  return written;
}

async function assignDistricts(db: Db) {
  await db.execute(sql`
    UPDATE localities l SET district_id = d.id, region_id = d.parent_id
    FROM admin_areas d
    WHERE d.level = 'district' AND d.valid_to IS NULL
      AND ST_Covers(d.boundary::geometry, l.location::geometry)
      AND l.district_id IS DISTINCT FROM d.id`);
}

async function linkNeighbourhoodsToTowns(db: Db) {
  await db.execute(sql`
    UPDATE localities n SET parent_id = (
      SELECT c.id FROM localities c
      WHERE c.type IN ('city', 'town') AND ST_DWithin(c.location, n.location, 20000)
      ORDER BY c.location <-> n.location LIMIT 1)
    WHERE n.type IN ('suburb', 'neighbourhood', 'quarter')`);
}

async function countLocalities(db: Db) {
  const [counts] = await db.execute<Record<string, number>>(sql`
    SELECT count(*)::int AS total,
           count(*) FILTER (WHERE type = 'city')::int AS cities,
           count(*) FILTER (WHERE type = 'town')::int AS towns,
           count(*) FILTER (WHERE type IN ('village', 'hamlet'))::int AS villages_hamlets,
           count(*) FILTER (WHERE type IN ('suburb', 'neighbourhood', 'quarter'))::int AS neighbourhoods,
           count(*) FILTER (WHERE district_id IS NULL)::int AS without_district
    FROM localities`);

  return counts;
}

export async function importLocalities(db: Db): Promise<TaskResult> {
  console.log('  fetching cities, towns, villages and neighbourhoods…');
  const elements = await overpassGhana(`node["place"~"^(${LOCALITY_TYPES.join('|')})$"]["name"](area.gh);`);

  const rows = elements.map(toLocalityRow).filter((row): row is LocalityRow => row !== null);
  const written = await upsertLocalities(db, rows);

  await assignDistricts(db);
  await linkNeighbourhoodsToTowns(db);

  return { written, ...(await countLocalities(db)) };
}
