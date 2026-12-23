// Review what people say is wrong with a place. Accepting applies the fix and
// locks the fields it changed, so the next import doesn't undo it.
//
//   pnpm reports                               list pending reports
//   pnpm reports accept <id>                   apply the fix
//   pnpm reports accept <id> --into <place>    a duplicate: merge it into <place>
//   pnpm reports reject <id> "reason"          decline it; the sender sees the reason
//   pnpm reports unlock <place> <field>        let imports update a field again
import {
  acceptReport,
  createDb,
  type PendingReport,
  pendingReports,
  ReviewError,
  rejectReport,
  unlockField,
} from '@placesgh/db';
import { lookup } from './sources/rules';

const { db, close } = createDb(process.env.DATABASE_URL!, { max: 2, statementTimeoutMs: 60_000 });

const osmMap = (lat: number, lng: number) =>
  `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=19/${lat}/${lng}`;

function printFix(row: PendingReport) {
  if (row.proposed_name) console.log(`  fix     name → "${row.proposed_name}"`);
  if (row.proposed_category) console.log(`  fix     category → ${row.proposed_category}`);
  if (row.proposed_lat !== null && row.proposed_lng !== null) {
    console.log(
      `  fix     move ${row.moved_m} m → ${row.proposed_lat.toFixed(6)}, ${row.proposed_lng.toFixed(6)}`,
    );
    console.log(`          ${osmMap(row.proposed_lat, row.proposed_lng)}`);
  }
}

function printReport(row: PendingReport) {
  console.log(`\n${row.id}  ${row.issue}`);
  console.log(`  place   ${row.place_name}  [${row.category}, ${row.status}]  ${row.place_id}`);
  console.log(`  where   ${row.lat.toFixed(6)}, ${row.lng.toFixed(6)}  ${row.area ?? ''}`);
  console.log(`  map     ${osmMap(row.lat, row.lng)}`);
  if (row.sources) console.log(`  from    ${row.sources}`);
  printFix(row);
  if (row.note) console.log(`  note    ${row.note}`);
  if (row.nearby) console.log(`  nearby  ${row.nearby}`);
  if (row.others) console.log(`  ⚠ ${row.others} more pending report(s) on this place`);
}

async function list() {
  const rows = await pendingReports(db);

  if (!rows.length) return console.log('Nothing waiting for review.');

  for (const row of rows) printReport(row);

  console.log(`\n${rows.length} waiting. Accept with: pnpm reports accept <id>`);
}

async function accept(reportId: string, rest: string[]) {
  const flag = rest.indexOf('--into');
  const changed = await acceptReport(db, reportId, flag >= 0 ? rest[flag + 1] : undefined);

  console.log(`Accepted ${reportId}: ${changed}`);
}

async function reject(reportId: string, reason: string) {
  await rejectReport(db, reportId, reason);
  console.log(`Declined ${reportId}: ${reason}`);
}

async function unlock(placeId: string, field: string | undefined) {
  await unlockField(db, placeId, field);
  console.log(`${placeId}: imports may update its ${field} again`);
}

type Command = { needsId: boolean; run: (id: string, rest: string[]) => Promise<void> };

const COMMANDS: Record<string, Command> = {
  list: { needsId: false, run: () => list() },
  accept: { needsId: true, run: (id, rest) => accept(id, rest) },
  reject: { needsId: true, run: (id, rest) => reject(id, rest.join(' ')) },
  unlock: { needsId: true, run: (id, rest) => unlock(id, rest[0]) },
};

async function runCommand(name: string, id: string | undefined, rest: string[]) {
  const command = lookup(COMMANDS, name);

  if (!command || (command.needsId && !id)) {
    console.log(
      'Usage: pnpm reports [list | accept <id> [--into <place>] | reject <id> "reason" | unlock <place> <field>]',
    );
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
