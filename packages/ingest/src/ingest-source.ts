import type { Db } from '@placesgh/db';
import { assignAreas } from './areas/assign';
import type { Source } from './define-source';
import { flagMissingPlaces } from './flag-missing';
import type { TaskResult } from './task';
import { upsertRecord } from './upsert';
import { validate } from './validate';

const emptyStats = () => ({
  added: 0,
  matched: 0,
  updated: 0,
  unchanged: 0,
  held_back: 0,
  rejected: 0,
  possibly_closed: 0,
});

function logRejections(rejections: Map<string, number>) {
  for (const [reason, count] of rejections) {
    console.log(`  rejected (${reason}): ${count}`);
  }
}

export async function ingestSource(db: Db, source: Source): Promise<TaskResult> {
  const stats = emptyStats();
  const rejections = new Map<string, number>();
  const seenIds: string[] = [];
  const categories = new Set<string>();

  for await (const record of await source.fetch()) {
    seenIds.push(record.sourceId);
    categories.add(record.category);

    const problem = validate(record);

    if (problem) {
      stats.rejected++;
      rejections.set(problem, (rejections.get(problem) ?? 0) + 1);
      continue;
    }

    stats[await upsertRecord(db, source, record)]++;
  }

  logRejections(rejections);

  stats.possibly_closed = await flagMissingPlaces(db, source, seenIds, [...categories]);

  const areas = await assignAreas(db);

  return { ...stats, ...areas };
}
