// A place several sources agree on keeps its name, category and location and
// only fills gaps, or each source's import would undo the other's. Two records
// from one source (an OSM point and its building) count as shared too.
import { placeSources, places } from '@placesgh/db';
import { count, eq } from 'drizzle-orm';
import type { SourceRecord } from '../define-source';
import { stableJson } from './stable-json';
import type { Tx } from './tx';

export type ExistingRecord = {
  placeId: string;
  raw: unknown;
  name: string;
  category: string;
  attributes: Record<string, unknown>;
  digitalAddress: string | null;
  status: 'active' | 'possibly_closed' | 'closed';
};

export async function isShared(tx: Tx, placeId: string): Promise<boolean> {
  const [{ n: sourceCount } = { n: 1 }] = await tx
    .select({ n: count() })
    .from(placeSources)
    .where(eq(placeSources.placeId, placeId));

  return sourceCount > 1;
}

// Unchanged only if both the source data and our reading of it are the same,
// so an improved category or denomination mapping still updates old rows.
export function isUnchanged(existing: ExistingRecord, record: SourceRecord, shared: boolean): boolean {
  const sameRaw = stableJson(existing.raw) === stableJson(record.raw ?? null);

  if (!sameRaw) return false;

  if (shared) {
    return (
      Object.keys(record.attributes ?? {}).every((key) => key in existing.attributes) &&
      (!record.digitalAddress || existing.digitalAddress !== null)
    );
  }

  return (
    existing.name === record.name.trim() &&
    existing.category === record.category &&
    stableJson(existing.attributes) === stableJson(record.attributes ?? {}) &&
    (!record.digitalAddress || existing.digitalAddress === record.digitalAddress)
  );
}

// An address is only ever filled in, never cleared; a shared place keeps its own.
function addressChange(existing: ExistingRecord, record: SourceRecord, shared: boolean) {
  const keepsOwn = shared && existing.digitalAddress;

  return record.digitalAddress && !keepsOwn ? { digitalAddress: record.digitalAddress } : {};
}

function attributeChange(existing: ExistingRecord, record: SourceRecord, shared: boolean) {
  return shared ? { ...(record.attributes ?? {}), ...existing.attributes } : (record.attributes ?? {});
}

export async function updatePlace(tx: Tx, existing: ExistingRecord, record: SourceRecord, shared: boolean) {
  const reopened = existing.status === 'possibly_closed';

  await tx
    .update(places)
    .set({
      ...(shared ? {} : { name: record.name.trim(), category: record.category, location: record.location }),
      ...(reopened ? { status: 'active' as const } : {}),
      attributes: attributeChange(existing, record, shared),
      ...addressChange(existing, record, shared),
    })
    .where(eq(places.id, existing.placeId));
}
