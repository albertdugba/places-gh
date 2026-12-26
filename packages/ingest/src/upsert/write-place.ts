import { newPlaceId, placeSources, places } from '@placesgh/db';
import { and, eq } from 'drizzle-orm';
import type { Source, SourceRecord } from '../define-source';
import { withAltNames } from './alt-names';
import type { Tx } from './tx';

export async function linkSource(tx: Tx, source: Source, record: SourceRecord, placeId: string) {
  await tx.insert(placeSources).values({
    source: source.id,
    sourceId: record.sourceId,
    placeId,
    license: record.license ?? source.license,
    url: record.url,
    raw: record.raw ?? null,
  });
}

export async function refreshSource(tx: Tx, source: Source, record: SourceRecord) {
  await tx
    .update(placeSources)
    .set({ raw: record.raw ?? null, url: record.url, fetchedAt: new Date() })
    .where(and(eq(placeSources.source, source.id), eq(placeSources.sourceId, record.sourceId)));
}

export async function addPlace(tx: Tx, source: Source, record: SourceRecord) {
  const id = newPlaceId();
  const name = record.name.trim();

  await tx.insert(places).values({
    id,
    name,
    altNames: withAltNames({ name, altNames: [] }, record.altNames),
    category: record.category,
    location: record.location,
    attributes: record.attributes ?? {},
    digitalAddress: record.digitalAddress ?? null,
    confidence: source.baseConfidence,
  });

  await linkSource(tx, source, record, id);
}
