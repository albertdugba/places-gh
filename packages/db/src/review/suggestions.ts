// Reviewing places people say are missing. Used by the API (decisions made on
// GitHub) and by `pnpm suggestions`.
import { and, eq, isNull, lt, type SQL, sql } from 'drizzle-orm';
import type { Db } from '../client';
import { newPlaceId } from '../ids';
import { type PlaceSuggestion, placeSources, placeSuggestions, places } from '../schema';
import { assignAreas } from './place-edits';
import { ReviewError, type Tx } from './tx';

export const BASIS_LABELS = {
  works_there: 'works there',
  visited: 'has been there',
  local_knowledge: 'knows the area',
};

// One reviewed person's word: more than an unreviewed import, less than two sources.
const ACCEPTED_CONFIDENCE = 0.6;

export type PendingSuggestion = {
  id: string;
  name: string;
  category: string;
  lat: number;
  lng: number;
  digital_address: string | null;
  basis: keyof typeof BASIS_LABELS;
  note: string | null;
  contributor_name: string | null;
  created_at: string;
  region: string | null;
  district: string | null;
  near: string | null;
};

function loadPending(db: Db, where: SQL = sql`true`) {
  return db.execute<PendingSuggestion>(sql`
    SELECT s.id, s.name, s.category, ST_Y(s.location::geometry) AS lat, ST_X(s.location::geometry) AS lng,
      s.digital_address, s.basis, s.note, s.contributor_name, s.created_at,
      r.name AS region, d.name AS district,
      (SELECT string_agg(format('%s %s (%s m)', p.id, p.name, round(ST_Distance(p.location, s.location))), '; ')
       FROM places p WHERE p.status = 'active' AND ST_DWithin(p.location, s.location, 300)
         AND similarity(p.name, s.name) > 0.3) AS near
    FROM place_suggestions s
    LEFT JOIN admin_areas d ON d.level = 'district' AND d.valid_to IS NULL AND ST_Covers(d.boundary::geometry, s.location::geometry)
    LEFT JOIN admin_areas r ON r.id = d.parent_id
    WHERE s.status = 'pending' AND ${where}
    ORDER BY s.created_at`);
}

export const pendingSuggestions = (db: Db) => loadPending(db);

export async function pendingSuggestion(db: Db, id: string) {
  const [row] = await loadPending(db, sql`s.id = ${id}`);

  return row;
}

export const unpublishedSuggestions = (db: Db, limit: number) =>
  db
    .select({ id: placeSuggestions.id })
    .from(placeSuggestions)
    .where(
      and(
        eq(placeSuggestions.status, 'pending'),
        isNull(placeSuggestions.githubIssue),
        // Newer ones are still being posted right after they were sent.
        lt(placeSuggestions.createdAt, sql`now() - interval '2 minutes'`),
      ),
    )
    .orderBy(placeSuggestions.createdAt)
    .limit(limit);

export async function setSuggestionIssue(db: Db, id: string, issue: number) {
  await db.update(placeSuggestions).set({ githubIssue: issue }).where(eq(placeSuggestions.id, id));
}

export async function suggestionIdForIssue(db: Db, issue: number) {
  const [row] = await db
    .select({ id: placeSuggestions.id })
    .from(placeSuggestions)
    .where(eq(placeSuggestions.githubIssue, issue));

  return row?.id;
}

async function findPending(db: Db, suggestionId: string): Promise<PlaceSuggestion> {
  const [suggestion] = await db
    .select()
    .from(placeSuggestions)
    .where(and(eq(placeSuggestions.id, suggestionId), eq(placeSuggestions.status, 'pending')));

  if (!suggestion) throw new ReviewError(`No pending suggestion ${suggestionId}: it may already be decided.`);

  return suggestion;
}

async function createPlace(tx: Tx, suggestion: PlaceSuggestion, placeId: string) {
  await tx.insert(places).values({
    id: placeId,
    name: suggestion.name,
    category: suggestion.category,
    location: suggestion.location,
    digitalAddress: suggestion.digitalAddress,
    confidence: ACCEPTED_CONFIDENCE,
  });

  await tx.insert(placeSources).values({
    source: 'community',
    sourceId: suggestion.id,
    placeId,
    license: 'ODbL-1.0',
    raw: {
      contributor: suggestion.contributorName ?? 'anonymous',
      basis: suggestion.basis,
      note: suggestion.note,
    },
  });
}

// Returns what changed, in a few words.
export async function acceptSuggestion(db: Db, suggestionId: string) {
  const suggestion = await findPending(db, suggestionId);
  const placeId = newPlaceId();

  await db.transaction(async (tx) => {
    await createPlace(tx, suggestion, placeId);
    await assignAreas(tx, placeId);
    await tx
      .update(placeSuggestions)
      .set({ status: 'accepted', placeId })
      .where(eq(placeSuggestions.id, suggestion.id));
  });

  return `${suggestion.name} is now place ${placeId}`;
}

export async function rejectSuggestion(db: Db, suggestionId: string, reason: string) {
  if (!reason) throw new ReviewError('Give a reason; the sender sees it.');

  const rejected = await db
    .update(placeSuggestions)
    .set({ status: 'rejected', reviewNote: reason })
    .where(and(eq(placeSuggestions.id, suggestionId), eq(placeSuggestions.status, 'pending')))
    .returning({ id: placeSuggestions.id });

  if (!rejected.length)
    throw new ReviewError(`No pending suggestion ${suggestionId}: it may already be decided.`);
}
