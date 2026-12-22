// What an import would do, without changing anything: every record goes
// through the real upsert inside a transaction that is then rolled back.
//
//   pnpm dry-run overture-worship
import { writeFile } from 'node:fs/promises';
import { createDb, type Db } from '@placesgh/db';
import type { Source, SourceRecord } from './define-source';
import { sources } from './sources';
import { upsertRecord } from './upsert';
import { validate } from './validate';

const SAMPLES_SHOWN = 15;

class Rollback extends Error {}

function findSource(name: string | undefined): Source {
  const source = sources.find((candidate) => candidate.name === name);

  if (!source) {
    console.error(
      `Usage: pnpm dry-run <source>\n  ${sources.map((candidate) => candidate.name).join('\n  ')}`,
    );
    process.exit(1);
  }

  return source;
}

async function rehearseUpsert(db: Db, source: Source, record: SourceRecord): Promise<string> {
  let outcome = '';

  await db
    .transaction(async (tx) => {
      outcome = await upsertRecord(tx as unknown as Db, source, record);
      throw new Rollback();
    })
    .catch((error) => {
      if (!(error instanceof Rollback)) throw error;
    });

  return outcome;
}

async function outcomeOf(db: Db, source: Source, record: SourceRecord): Promise<string> {
  const problem = validate(record);

  return problem ? `rejected (${problem})` : rehearseUpsert(db, source, record);
}

const describe = (record: SourceRecord) =>
  `${record.name} (${record.category}) ${record.location.lat.toFixed(5)},${record.location.lng.toFixed(5)}`;

// Fisher–Yates on a copy, so the saved file keeps records in the order they came.
function randomSample<T>(items: T[], count: number): T[] {
  const shuffled = [...items];

  for (let index = shuffled.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other]!, shuffled[index]!];
  }

  return shuffled.slice(0, count);
}

function printSummary(counts: Record<string, number>, samples: Record<string, string[]>) {
  console.log(counts);

  for (const [outcome, examples] of Object.entries(samples)) {
    console.log(`\n${outcome}: e.g.`);

    for (const example of randomSample(examples, SAMPLES_SHOWN)) {
      console.log(`  ${example}`);
    }
  }
}

const name = process.argv[2];
const source = findSource(name);
const { db, close } = createDb(process.env.DATABASE_URL!, { max: 2 });

const counts: Record<string, number> = {};
const samples: Record<string, string[]> = {};

try {
  for await (const record of await source.fetch()) {
    const outcome = await outcomeOf(db, source, record);

    counts[outcome] = (counts[outcome] ?? 0) + 1;
    samples[outcome] ??= [];
    samples[outcome].push(describe(record));
  }

  printSummary(counts, samples);

  const outputFile = `${process.env.DRY_RUN_OUT ?? '.cache'}/dry-run-${name}.json`;
  await writeFile(outputFile, JSON.stringify(samples, null, 1));
  console.log(`\nAll records by outcome: ${outputFile}`);
} finally {
  await close();
}
