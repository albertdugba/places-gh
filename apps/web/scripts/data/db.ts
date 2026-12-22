import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createDb } from '@placesgh/db';

const DATA_DIR = join(import.meta.dirname, '../../src/data');

export const { db, close } = createDb(process.env.DATABASE_URL!, { max: 2, statementTimeoutMs: 120_000 });

export function writeData(name: string, data: unknown) {
  writeFileSync(join(DATA_DIR, name), `${JSON.stringify(data)}\n`);
}
