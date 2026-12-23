// A second source's record joins a place we already have. The place keeps its
// name, category and location; it gains an alternative name, missing
// attributes and an address, and becomes more trusted.
import { type Denomination, isGenericName } from '@placesgh/categories';
import { places } from '@placesgh/db';
import { eq } from 'drizzle-orm';
import type { Source, SourceRecord } from '../define-source';
import { combinedConfidence } from '../match';
import type { Tx } from './tx';
import { linkSource } from './write-place';

type MatchedPlace = {
  name: string;
  altNames: string[];
  attributes: Record<string, unknown>;
  confidence: number;
  verification: 'unverified' | 'corroborated' | 'field_verified' | 'official';
  digitalAddress: string | null;
  lockedFields: string[];
};

async function loadPlace(tx: Tx, placeId: string): Promise<MatchedPlace> {
  const [place] = await tx
    .select({
      name: places.name,
      altNames: places.altNames,
      attributes: places.attributes,
      confidence: places.confidence,
      verification: places.verification,
      digitalAddress: places.digitalAddress,
      lockedFields: places.lockedFields,
    })
    .from(places)
    .where(eq(places.id, placeId));

  if (!place) throw new Error(`matched place ${placeId} disappeared`);

  return place;
}

function withAltName(place: MatchedPlace, name: string): string[] {
  const knownNames = [place.name, ...place.altNames].map((known) => known.toLowerCase());

  return knownNames.includes(name.toLowerCase()) ? place.altNames : [...place.altNames, name];
}

// A church pinned only as "ICGC" takes the branch's own name, e.g. "ICGC Christ Temple".
function shouldTakeName(place: MatchedPlace, name: string): boolean {
  const body = place.attributes.denomination as Denomination | undefined;

  return Boolean(
    !place.lockedFields.includes('name') &&
      body &&
      isGenericName(place.name, body) &&
      !isGenericName(name, body),
  );
}

function names(place: MatchedPlace, name: string) {
  const altNames = withAltName(place, name);

  if (!shouldTakeName(place, name)) return { altNames };

  return { name, altNames: [...altNames.filter((alt) => alt !== name), place.name] };
}

export async function mergeInto(tx: Tx, source: Source, record: SourceRecord, placeId: string) {
  const place = await loadPlace(tx, placeId);
  const name = record.name.trim();

  await tx
    .update(places)
    .set({
      ...names(place, name),
      attributes: { ...(record.attributes ?? {}), ...place.attributes },
      confidence: combinedConfidence(place.confidence, source.baseConfidence),
      verification: place.verification === 'unverified' ? 'corroborated' : place.verification,
      digitalAddress: place.digitalAddress ?? record.digitalAddress ?? null,
    })
    .where(eq(places.id, placeId));

  await linkSource(tx, source, record, placeId);
}
