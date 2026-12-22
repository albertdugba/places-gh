// The same place mapped twice (often an OSM point and its building) shows up as
// two pins. This finds such pairs and merges them.
//
//   pnpm merge-duplicates           list what would be merged; changes nothing
//   pnpm merge-duplicates --apply   merge them
//
// Deliberately cautious: same category and denomination, within 25 m, and one
// name the same as or containing the other.
import { createDb } from '@placesgh/db';
import { sql } from 'drizzle-orm';

type Pair = {
  a: string;
  b: string;
  a_name: string;
  b_name: string;
  a_sources: number;
  b_sources: number;
  m: number;
  category: string;
};

type Merge = { keep: string; drop: string; keepName: string; dropName: string; metres: number };

const MIN_CONTAINED_LENGTH = 4;

// "… (Old Building)" and "… (New Building)" are two buildings.
const QUALIFIER = /\b(old|new|annex|annexe|extension|block|phase|wing|campus)\b/i;

const { db, close } = createDb(process.env.DATABASE_URL!, { max: 2, statementTimeoutMs: 120_000 });

const normalize = (name: string) =>
  name
    .toLowerCase()
    .replace(/['’`.]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(premises|the)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function findNearbyPairs() {
  return db.execute<Pair>(sql`
    SELECT a.id AS a, b.id AS b, a.name AS a_name, b.name AS b_name, a.category,
      (SELECT count(*)::int FROM place_sources WHERE place_id = a.id) AS a_sources,
      (SELECT count(*)::int FROM place_sources WHERE place_id = b.id) AS b_sources,
      round(ST_Distance(a.location, b.location))::int AS m
    FROM places a
    JOIN places b ON a.id < b.id AND b.category = a.category AND b.status = 'active'
      AND ST_DWithin(a.location, b.location, 25)
      AND coalesce(a.attributes->>'denomination', '') = coalesce(b.attributes->>'denomination', '')
    WHERE a.status = 'active'
    ORDER BY m`);
}

function namesOverlap(pair: Pair): boolean {
  const [a, b] = [normalize(pair.a_name), normalize(pair.b_name)];

  if (a === b) return true;

  return Math.min(a.length, b.length) >= MIN_CONTAINED_LENGTH && (a.includes(b) || b.includes(a));
}

function namesDifferByQualifier(pair: Pair): boolean {
  const aQualified = QUALIFIER.test(pair.a_name);
  const bQualified = QUALIFIER.test(pair.b_name);

  return aQualified !== bQualified || (aQualified && normalize(pair.a_name) !== normalize(pair.b_name));
}

// The one with more sources wins, then the more specific (longer) name.
function toMerge(pair: Pair): Merge {
  const keepA =
    pair.a_sources !== pair.b_sources
      ? pair.a_sources > pair.b_sources
      : pair.a_name.length >= pair.b_name.length;

  return keepA
    ? { keep: pair.a, drop: pair.b, keepName: pair.a_name, dropName: pair.b_name, metres: pair.m }
    : { keep: pair.b, drop: pair.a, keepName: pair.b_name, dropName: pair.a_name, metres: pair.m };
}

// Each place takes part in at most one merge per run.
function planMerges(pairs: Pair[]): Merge[] {
  const merges: Merge[] = [];
  const taken = new Set<string>();

  for (const pair of pairs) {
    if (!namesOverlap(pair) || namesDifferByQualifier(pair)) continue;
    if (taken.has(pair.a) || taken.has(pair.b)) continue;

    const merge = toMerge(pair);
    taken.add(merge.keep).add(merge.drop);
    merges.push(merge);
  }

  return merges;
}

function printPlan(merges: Merge[]) {
  for (const merge of merges) {
    console.log(`${String(merge.metres).padStart(3)} m  keep "${merge.keepName}"  ← "${merge.dropName}"`);
  }

  console.log(`\n${merges.length} duplicate pairs.`);
}

async function applyMerge({ keep, drop }: Merge) {
  await db.transaction(async (tx) => {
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
  });
}

const shouldApply = process.argv.includes('--apply');
const merges = planMerges(await findNearbyPairs());

printPlan(merges);

if (shouldApply) {
  for (const merge of merges) await applyMerge(merge);
  console.log(`Merged ${merges.length}.`);
} else {
  console.log('Dry run: nothing changed. Add --apply to merge.');
}

await close();
