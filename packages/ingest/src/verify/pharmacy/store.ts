// We never move a pin or rename a place: the register has no coordinates and its names are legal names.
import { type Db, placeSources, places } from '@placesgh/db';
import { eq, sql } from 'drizzle-orm';
import type { Decision } from './decide';
import type { Licence } from './types';

type Match = Extract<Decision, { kind: 'matched' }>;
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

const SEARCH_PAGE = 'https://portal.pcghana.gov.gh/license-search';

const primaryLicence = (licences: Licence[]) =>
  licences.toSorted((a, b) => (a.business_type ?? '').localeCompare(b.business_type ?? ''))[0]!;

async function saveLicenceSource(tx: Tx, placeId: string, licence: Licence) {
  const raw = { ...licence };

  await tx
    .insert(placeSources)
    .values({
      source: 'pcghana',
      sourceId: licence.license_number,
      placeId,
      license: 'Public register',
      url: SEARCH_PAGE,
      raw,
    })
    .onConflictDoUpdate({
      target: [placeSources.source, placeSources.sourceId],
      set: { placeId, raw, fetchedAt: new Date() },
    });
}

function licenceAttribute(match: Match, primary: Licence) {
  const others = match.licences.slice(1).map((licence) => licence.license_number);

  return {
    number: primary.license_number,
    type: primary.business_type ?? null,
    status: primary.in_good_standing ?? null,
    address: primary.location,
    regulator: 'Pharmacy Council of Ghana',
    matched_by: match.fit === 'street' ? 'name and town' : 'name and district',
    checked_at: new Date().toISOString().slice(0, 10),
    ...(others.length ? { other_numbers: others } : {}),
  };
}

async function markVerified(tx: Tx, placeId: string, match: Match, primary: Licence) {
  const licence = licenceAttribute(match, primary);
  const inGoodStanding = primary.in_good_standing === 'In Good Standing';

  await tx
    .update(places)
    .set({
      attributes: sql`${places.attributes} || ${JSON.stringify({ licence })}::jsonb`,
      ...(inGoodStanding ? { verification: 'official' as const } : {}),
      lastVerifiedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(places.id, placeId));
}

export async function storeMatch(db: Db, placeId: string, match: Match) {
  const primary = primaryLicence(match.licences);

  await db.transaction(async (tx) => {
    for (const licence of match.licences) {
      await saveLicenceSource(tx, placeId, licence);
    }

    await markVerified(tx, placeId, match, primary);
  });
}
