// A record is matched first by its own source id, so re-imports update their
// own rows; then by name and distance against other sources (match.ts). Only
// when neither finds a place is a new one added.
import { type Db, placeSources, places } from '@placesgh/db';
import { and, eq } from 'drizzle-orm';
import type { Source, SourceRecord } from './define-source';
import { categoryGroup, decideMatch } from './match';
import { findCandidates } from './upsert/find-candidates';
import { mergeInto } from './upsert/merge-into';
import type { Tx } from './upsert/tx';
import { type ExistingRecord, isShared, isUnchanged, updatePlace } from './upsert/update-existing';
import { addPlace, refreshSource } from './upsert/write-place';

export type UpsertResult = 'added' | 'matched' | 'updated' | 'unchanged' | 'held_back';

async function findOwnRecord(
  tx: Tx,
  source: Source,
  record: SourceRecord,
): Promise<ExistingRecord | undefined> {
  const [existing] = await tx
    .select({
      placeId: placeSources.placeId,
      raw: placeSources.raw,
      name: places.name,
      category: places.category,
      location: places.location,
      attributes: places.attributes,
      digitalAddress: places.digitalAddress,
      status: places.status,
      lockedFields: places.lockedFields,
    })
    .from(placeSources)
    .innerJoin(places, eq(places.id, placeSources.placeId))
    .where(and(eq(placeSources.source, source.id), eq(placeSources.sourceId, record.sourceId)));

  return existing;
}

const matchInput = (record: SourceRecord) => ({
  name: record.name.trim(),
  category: record.category,
  denomination: (record.attributes?.denomination as string | undefined) ?? null,
});

function shouldHoldBack(
  source: Source,
  record: SourceRecord,
  candidates: { distance: number; category: string }[],
) {
  const within = source.holdBackWithin;
  const group = categoryGroup(record.category);

  if (!within) return false;

  return candidates.some(
    (candidate) => candidate.distance <= within && categoryGroup(candidate.category) === group,
  );
}

async function insertOrMatch(tx: Tx, source: Source, record: SourceRecord): Promise<UpsertResult> {
  const candidates = await findCandidates(tx, source, record);
  const match = decideMatch(matchInput(record), candidates);

  if (match) {
    await mergeInto(tx, source, record, match.placeId);
    return 'matched';
  }

  if (shouldHoldBack(source, record, candidates)) return 'held_back';

  await addPlace(tx, source, record);
  return 'added';
}

async function updateOwn(
  tx: Tx,
  source: Source,
  record: SourceRecord,
  existing: ExistingRecord,
): Promise<UpsertResult> {
  const shared = await isShared(tx, existing.placeId);
  const reopened = existing.status === 'possibly_closed' && !existing.lockedFields.includes('status');

  if (isUnchanged(existing, record, shared) && !reopened) return 'unchanged';

  await updatePlace(tx, existing, record, shared);
  await refreshSource(tx, source, record);
  return 'updated';
}

export async function upsertRecord(db: Db, source: Source, record: SourceRecord): Promise<UpsertResult> {
  return db.transaction(async (tx) => {
    const existing = await findOwnRecord(tx, source, record);

    return existing ? updateOwn(tx, source, record, existing) : insertOrMatch(tx, source, record);
  });
}
