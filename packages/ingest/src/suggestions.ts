// Review places people say are missing.
//
//   pnpm suggestions                       list pending suggestions
//   pnpm suggestions accept <id>           add it as a place
//   pnpm suggestions reject <id> "reason"  decline it; the sender sees the reason
import {
  acceptSuggestion,
  BASIS_LABELS,
  createDb,
  type PendingSuggestion,
  pendingSuggestions,
  ReviewError,
  rejectSuggestion,
} from '@placesgh/db';
import { lookup } from './sources/rules';

const { db, close } = createDb(process.env.DATABASE_URL!, { max: 2, statementTimeoutMs: 60_000 });

function printSuggestion(row: PendingSuggestion) {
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
  const rows = await pendingSuggestions(db);

  if (!rows.length) return console.log('Nothing waiting for review.');

  for (const row of rows) printSuggestion(row);

  console.log(`\n${rows.length} waiting. Accept with: pnpm suggestions accept <id>`);
}

async function accept(suggestionId: string) {
  console.log(`Accepted: ${await acceptSuggestion(db, suggestionId)}`);
}

async function reject(suggestionId: string, reason: string) {
  await rejectSuggestion(db, suggestionId, reason);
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
  console.error(error instanceof ReviewError ? error.message : error);
  process.exitCode = 1;
} finally {
  await close();
}
