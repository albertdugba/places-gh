// Checks our pharmacies against the Pharmacy Council of Ghana's public licence search.
//
//   pnpm verify:pharmacies            look up and report; changes nothing
//   pnpm verify:pharmacies --write    also store licences for confident matches
//   pnpm verify:pharmacies --limit 50 only the first 50 pharmacies
//
// We store the licence number, type, status and licensed address, never the
// superintendent pharmacist's name.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDb, type Db } from '@placesgh/db';
import { sql } from 'drizzle-orm';
import { checkPharmacy, type Outcome } from './pharmacy/check';
import { storeMatch } from './pharmacy/store';
import type { OurPharmacy } from './pharmacy/types';

const REPORT_FILE = resolve(dirname(fileURLToPath(import.meta.url)), '../../.cache/pcghana-report.json');
const PROGRESS_EVERY = 25;

type ReportRow = OurPharmacy & { outcome: Outcome };

function readOptions() {
  const limitIndex = process.argv.indexOf('--limit');

  return {
    write: process.argv.includes('--write'),
    limit: limitIndex > 0 ? Number(process.argv[limitIndex + 1]) : undefined,
  };
}

function loadPharmacies(db: Db, limit?: number) {
  return db.execute<OurPharmacy>(sql`
    SELECT p.id, p.name, r.name AS region, d.name AS district, l.name AS locality, n.name AS neighbourhood
    FROM places p
    LEFT JOIN admin_areas r ON r.id = p.region_id
    LEFT JOIN admin_areas d ON d.id = p.district_id
    LEFT JOIN localities l ON l.id = p.locality_id
    LEFT JOIN localities n ON n.id = p.neighbourhood_id
    WHERE p.category = 'health.pharmacy' AND p.status = 'active'
    ORDER BY p.region_id NULLS LAST, p.name
    ${limit ? sql`LIMIT ${limit}` : sql``}`);
}

function logProgress(
  position: string,
  pharmacy: OurPharmacy,
  outcome: Outcome,
  tally: Record<string, number>,
  index: number,
) {
  if (outcome.kind === 'matched') {
    const licence = outcome.licences[0]!;
    console.log(
      `${position} ✓ ${outcome.fit} ${pharmacy.name} → ${licence.name} ${licence.license_number} (${licence.in_good_standing})`,
    );
  } else if (index % PROGRESS_EVERY === 0) {
    console.log(`${position} …`, JSON.stringify(tally));
  }
}

function writeReport(report: ReportRow[]) {
  mkdirSync(dirname(REPORT_FILE), { recursive: true });
  writeFileSync(REPORT_FILE, JSON.stringify(report, null, 1));
}

async function main() {
  const { write, limit } = readOptions();
  const { db, close } = createDb(process.env.DATABASE_URL!, { max: 2, statementTimeoutMs: 60_000 });

  const pharmacies = await loadPharmacies(db, limit);
  const tally: Record<string, number> = {};
  const report: ReportRow[] = [];

  for (const [offset, pharmacy] of pharmacies.entries()) {
    const index = offset + 1;
    const outcome = await checkPharmacy(pharmacy);

    tally[outcome.kind] = (tally[outcome.kind] ?? 0) + 1;
    report.push({ ...pharmacy, outcome });
    logProgress(`${index}/${pharmacies.length}`, pharmacy, outcome, tally, index);

    if (write && outcome.kind === 'matched') await storeMatch(db, pharmacy.id, outcome);
  }

  writeReport(report);

  console.log('\nDone.', JSON.stringify(tally));
  console.log(
    write ? 'Licences stored for every match.' : 'Dry run: nothing written. Add --write to store matches.',
  );
  console.log(`Full report: ${REPORT_FILE}`);

  await close();
}

await main();
