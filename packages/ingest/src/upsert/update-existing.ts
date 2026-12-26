// A place several sources agree on keeps its name, category and location and
// only fills gaps, or each source's import would undo the other's. Two records
// from one source (an OSM point and its building) count as shared too.
// Fields a reviewed correction locked are never overwritten.
import { CORRECTION_SOURCE, type LngLat, type LockableField, placeSources, places } from '@placesgh/db';
import { and, count, eq, ne } from 'drizzle-orm';
import type { SourceRecord } from '../define-source';
import { missingAltNames, withAltNames } from './alt-names';
import { stableJson } from './stable-json';
import type { Tx } from './tx';

export type ExistingRecord = {
  placeId: string;
  raw: unknown;
  name: string;
  altNames: string[];
  category: string;
  location: LngLat;
  attributes: Record<string, unknown>;
  digitalAddress: string | null;
  status: 'active' | 'possibly_closed' | 'closed';
  lockedFields: LockableField[];
};

export async function isShared(tx: Tx, placeId: string): Promise<boolean> {
  const [{ n: sourceCount } = { n: 1 }] = await tx
    .select({ n: count() })
    .from(placeSources)
    .where(and(eq(placeSources.placeId, placeId), ne(placeSources.source, CORRECTION_SOURCE)));

  return sourceCount > 1;
}

// Unchanged only if both the source data and our reading of it are the same,
// so an improved category or denomination mapping still updates old rows.
export function isUnchanged(existing: ExistingRecord, record: SourceRecord, shared: boolean): boolean {
  const sameRaw = stableJson(existing.raw) === stableJson(record.raw ?? null);

  if (!sameRaw || missingAltNames(existing, record.altNames).length) return false;

  if (shared) {
    return (
      Object.keys(record.attributes ?? {}).every((key) => key in existing.attributes) &&
      (!record.digitalAddress || existing.digitalAddress !== null)
    );
  }

  const locked = new Set(existing.lockedFields);

  return (
    (locked.has('name') || existing.name === record.name.trim()) &&
    (locked.has('category') || existing.category === record.category) &&
    (locked.has('location') || sameLocation(existing.location, record.location)) &&
    stableJson(existing.attributes) === stableJson(record.attributes ?? {}) &&
    (!record.digitalAddress || existing.digitalAddress === record.digitalAddress)
  );
}

function sameLocation(a: LngLat, b: LngLat): boolean {
  return a.lng === b.lng && a.lat === b.lat;
}

// An address is only ever filled in, never cleared; a shared place keeps its own.
function addressChange(existing: ExistingRecord, record: SourceRecord, shared: boolean) {
  const keepsOwn = shared && existing.digitalAddress;

  return record.digitalAddress && !keepsOwn ? { digitalAddress: record.digitalAddress } : {};
}

function attributeChange(existing: ExistingRecord, record: SourceRecord, shared: boolean) {
  return shared ? { ...(record.attributes ?? {}), ...existing.attributes } : (record.attributes ?? {});
}

// What this source may still set, once shared places and locked fields are left out.
export function coreChange(existing: ExistingRecord, record: SourceRecord, shared: boolean) {
  if (shared) return {};

  const core = { name: record.name.trim(), category: record.category, location: record.location };

  return Object.fromEntries(
    Object.entries(core).filter(([field]) => !existing.lockedFields.includes(field as LockableField)),
  ) as Partial<typeof core>;
}

export async function updatePlace(tx: Tx, existing: ExistingRecord, record: SourceRecord, shared: boolean) {
  const core = coreChange(existing, record, shared);
  const reopened = existing.status === 'possibly_closed' && !existing.lockedFields.includes('status');

  await tx
    .update(places)
    .set({
      ...core,
      altNames: withAltNames({ name: core.name ?? existing.name, altNames: existing.altNames }, record.altNames),
      ...(reopened ? { status: 'active' as const } : {}),
      attributes: attributeChange(existing, record, shared),
      ...addressChange(existing, record, shared),
    })
    .where(eq(places.id, existing.placeId));
}
