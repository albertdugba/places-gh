// Review places people say are missing.
//
//   pnpm suggestions                       list pending suggestions
//   pnpm suggestions accept <id>           add it as a place
//   pnpm suggestions reject <id> "reason"  decline it; the sender sees the reason
import {
  createDb,
  nearestLocalityId,
  nearestNeighbourhoodId,
  newPlaceId,
  type PlaceSuggestion,
  placeSources,
  placeSuggestions,
  places,
} from '@placesgh/db';
import { and, eq, sql } from 'drizzle-orm';
import { lookup } from './sources/rules';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const BASIS_LABELS = {
  works_there: 'works there',
  visited: 'has been there',
  local_knowledge: 'knows the area',
};

// One reviewed person's word: more than an unreviewed import, less than two sources.
const ACCEPTED_CONFIDENCE = 0.6;

type PendingRow = {
  id: string;
  name: string;
  category: string;
  lat: number;
  lng: number;
  digital_address: string | null;
  basis: keyof typeof BASIS_LABELS;
  note: string | null;
  contributor_name: string | null;
  created_at: string;
  region: string | null;
  district: string | null;
  near: string | null;
};

const { db, close } = createDb(process.env.DATABASE_URL!, { max: 2, statementTimeoutMs: 60_000 });

function loadPending() {
  return db.execute<PendingRow>(sql`
    SELECT s.id, s.name, s.category, ST_Y(s.location::geometry) AS lat, ST_X(s.location::geometry) AS lng,
      s.digital_address, s.basis, s.note, s.contributor_name, s.created_at,
      r.name AS region, d.name AS district,
      (SELECT string_agg(format('%s (%s m)', p.name, round(ST_Distance(p.location, s.location))), '; ')
       FROM places p WHERE p.status = 'active' AND ST_DWithin(p.location, s.location, 300)
         AND similarity(p.name, s.name) > 0.3) AS near
    FROM place_suggestions s
    LEFT JOIN admin_areas d ON d.level = 'district' AND d.valid_to IS NULL AND ST_Covers(d.boundary::geometry, s.location::geometry)
    LEFT JOIN admin_areas r ON r.id = d.parent_id
    WHERE s.status = 'pending'
    ORDER BY s.created_at`);
}

function printSuggestion(row: PendingRow) {
  const area = [row.district, row.region].filter(Boolean).join(', ');

  console.log(`\n${row.id}  ${row.name}  [${row.category}]`);
  console.log(`  where   ${row.lat.toFixed(6)}, ${row.lng.toFixed(6)}  ${area}`);
  console.log(
    `  map     https://www.openstreetmap.org/?mlat=${row.lat}&mlon=${row.lng}#map=19/${row.lat}/${row.lng}`,
  );

  if (row.digital_address) console.log(`  GPS     ${row.digital_address}`);
  console.log(`  sender  ${row.contributor_name ?? 'anonymous'}, ${BASIS_LABELS[row.basis]}`);
  if (row.note) console.log(`  note    ${row.note}`);
  if (row.near) console.log(`  ⚠ similar nearby: ${row.near}`);
}

async function list() {
  const rows = await loadPending();

  if (!rows.length) return console.log('Nothing waiting for review.');

  for (const row of rows) printSuggestion(row);

  console.log(`\n${rows.length} waiting. Accept with: pnpm suggestions accept <id>`);
}

async function findPending(suggestionId: string): Promise<PlaceSuggestion> {
  const [suggestion] = await db
    .select()
    .from(placeSuggestions)
    .where(and(eq(placeSuggestions.id, suggestionId), eq(placeSuggestions.status, 'pending')));

  if (!suggestion) throw new Error(`No pending suggestion ${suggestionId}`);

  return suggestion;
}

async function createPlace(tx: Tx, suggestion: PlaceSuggestion, placeId: string) {
  await tx.insert(places).values({
    id: placeId,
    name: suggestion.name,
    category: suggestion.category,
    location: suggestion.location,
    digitalAddress: suggestion.digitalAddress,
    confidence: ACCEPTED_CONFIDENCE,
  });

  await tx.insert(placeSources).values({
    source: 'community',
    sourceId: suggestion.id,
    placeId,
    license: 'ODbL-1.0',
    raw: {
      contributor: suggestion.contributorName ?? 'anonymous',
      basis: suggestion.basis,
      note: suggestion.note,
    },
  });
}

// The same rules every import uses.
async function assignAreas(tx: Tx, placeId: string) {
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

async function accept(suggestionId: string) {
  const suggestion = await findPending(suggestionId);
  const placeId = newPlaceId();

  await db.transaction(async (tx) => {
    await createPlace(tx, suggestion, placeId);
    await assignAreas(tx, placeId);
    await tx
      .update(placeSuggestions)
      .set({ status: 'accepted', placeId })
      .where(eq(placeSuggestions.id, suggestion.id));
  });

  console.log(`Accepted: ${suggestion.name} is now place ${placeId}`);
}

async function reject(suggestionId: string, reason: string) {
  if (!reason) throw new Error('Give a reason; the sender sees it.');

  const rejected = await db
    .update(placeSuggestions)
    .set({ status: 'rejected', reviewNote: reason })
    .where(and(eq(placeSuggestions.id, suggestionId), eq(placeSuggestions.status, 'pending')))
    .returning({ id: placeSuggestions.id });

  if (!rejected.length) throw new Error(`No pending suggestion ${suggestionId}`);

  console.log(`Declined ${suggestionId}: ${reason}`);
}

type Command = { needsId: boolean; run: (id: string, rest: string[]) => Promise<void> };

const COMMANDS: Record<string, Command> = {
  list: { needsId: false, run: () => list() },
  accept: { needsId: true, run: (id) => accept(id) },
  reject: { needsId: true, run: (id, rest) => reject(id, rest.join(' ')) },
};

async function runCommand(name: string, id: string | undefined, rest: string[]) {
  const command = lookup(COMMANDS, name);

  if (!command || (command.needsId && !id)) {
    console.log('Usage: pnpm suggestions [list | accept <id> | reject <id> "reason"]');
    return;
  }

  await command.run(id!, rest);
}

const [command = 'list', id, ...rest] = process.argv.slice(2);

try {
  await runCommand(command, id, rest);
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
} finally {
  await close();
}
