// Reviewing what people say is wrong with a place. Accepting applies the fix
// and locks the fields it changed, so the next import doesn't undo it. Used by
// the API (decisions made on GitHub) and by `pnpm reports`.
import { and, eq, isNull, lt, type SQL, sql } from 'drizzle-orm';
import type { Db } from '../client';
import {
  CORRECTION_SOURCE,
  LOCKABLE_FIELDS,
  type LockableField,
  type PlaceReport,
  placeReports,
  placeSources,
  places,
} from '../schema';
import { assignAreas, mergePlaces } from './place-edits';
import { ReviewError, type Tx } from './tx';

export type PendingReport = {
  id: string;
  issue: PlaceReport['issue'];
  place_id: string;
  place_name: string;
  category: string;
  status: string;
  lat: number;
  lng: number;
  proposed_name: string | null;
  proposed_category: string | null;
  proposed_lat: number | null;
  proposed_lng: number | null;
  moved_m: number | null;
  note: string | null;
  area: string | null;
  sources: string | null;
  others: number;
  nearby: string | null;
};

type Fix = { fields: LockableField[]; describe: string };

function loadPending(db: Db, where: SQL = sql`true`) {
  return db.execute<PendingReport>(sql`
    SELECT r.id, r.issue, p.id AS place_id, p.name AS place_name, p.category, p.status,
      ST_Y(p.location::geometry) AS lat, ST_X(p.location::geometry) AS lng,
      r.proposed_name, r.proposed_category,
      ST_Y(r.proposed_location::geometry) AS proposed_lat, ST_X(r.proposed_location::geometry) AS proposed_lng,
      round(ST_Distance(p.location, r.proposed_location))::int AS moved_m,
      r.note,
      concat_ws(', ', d.name, g.name) AS area,
      (SELECT string_agg(concat_ws(' ', s.source, s.source_id, s.url), '; ') FROM place_sources s WHERE s.place_id = p.id) AS sources,
      (SELECT count(*)::int FROM place_reports o WHERE o.place_id = p.id AND o.status = 'pending' AND o.id <> r.id) AS others,
      CASE WHEN r.issue = 'duplicate' THEN
        (SELECT string_agg(format('%s %s (%s m)', n.id, n.name, round(ST_Distance(n.location, p.location))), '; ')
         FROM places n WHERE n.id <> p.id AND n.status = 'active' AND ST_DWithin(n.location, p.location, 150)
           AND (similarity(n.name, p.name) > 0.3 OR n.category = p.category))
      END AS nearby
    FROM place_reports r
    JOIN places p ON p.id = r.place_id
    LEFT JOIN admin_areas d ON d.id = p.district_id
    LEFT JOIN admin_areas g ON g.id = p.region_id
    WHERE r.status = 'pending' AND ${where}
    ORDER BY r.created_at`);
}

export const pendingReports = (db: Db) => loadPending(db);

export async function pendingReport(db: Db, id: string) {
  const [row] = await loadPending(db, sql`r.id = ${id}`);

  return row;
}

// Pending reports not yet posted to GitHub, oldest first.
export const unpublishedReports = (db: Db, limit: number) =>
  db
    .select({ id: placeReports.id })
    .from(placeReports)
    .where(
      and(
        eq(placeReports.status, 'pending'),
        isNull(placeReports.githubIssue),
        // Newer ones are still being posted right after they were sent.
        lt(placeReports.createdAt, sql`now() - interval '2 minutes'`),
      ),
    )
    .orderBy(placeReports.createdAt)
    .limit(limit);

export async function setReportIssue(db: Db, id: string, issue: number) {
  await db.update(placeReports).set({ githubIssue: issue }).where(eq(placeReports.id, id));
}

export async function reportIdForIssue(db: Db, issue: number) {
  const [row] = await db
    .select({ id: placeReports.id })
    .from(placeReports)
    .where(eq(placeReports.githubIssue, issue));

  return row?.id;
}

async function findPending(db: Db, reportId: string): Promise<PlaceReport> {
  const [report] = await db
    .select()
    .from(placeReports)
    .where(and(eq(placeReports.id, reportId), eq(placeReports.status, 'pending')));

  if (!report) throw new ReviewError(`No pending report ${reportId}: it may already be decided.`);

  return report;
}

async function lock(tx: Tx, placeId: string, fields: LockableField[]) {
  await tx.execute(sql`
    UPDATE places SET updated_at = now(),
      locked_fields = (SELECT array_agg(DISTINCT f ORDER BY f) FROM unnest(locked_fields || string_to_array(${fields.join(',')}, ',')) f)
    WHERE id = ${placeId}`);
}

// The fix stays on record as a source, so the place shows where it came from.
async function recordCorrection(tx: Tx, report: PlaceReport, fields: LockableField[]) {
  await tx.insert(placeSources).values({
    source: CORRECTION_SOURCE,
    sourceId: report.id,
    placeId: report.placeId,
    license: 'ODbL-1.0',
    raw: { issue: report.issue, fields },
  });
}

function required<T>(value: T | null, what: string): T {
  if (value === null) throw new ReviewError(`The report has no ${what}.`);

  return value;
}

// The old name stays searchable as an alternative.
async function rename(tx: Tx, report: PlaceReport): Promise<Fix> {
  const name = required(report.proposedName, 'new name');

  await tx.execute(sql`
    UPDATE places SET
      alt_names = (SELECT coalesce(array_agg(DISTINCT n), '{}') FROM unnest(alt_names || ARRAY[name]) n WHERE n <> ${name}),
      name = ${name}
    WHERE id = ${report.placeId}`);

  return { fields: ['name'], describe: `renamed to "${name}"` };
}

async function recategorize(tx: Tx, report: PlaceReport): Promise<Fix> {
  const category = required(report.proposedCategory, 'new category');

  await tx.update(places).set({ category }).where(eq(places.id, report.placeId));

  return { fields: ['category'], describe: `now ${category}` };
}

async function move(tx: Tx, report: PlaceReport): Promise<Fix> {
  const location = required(report.proposedLocation, 'new location');

  await tx.update(places).set({ location }).where(eq(places.id, report.placeId));
  await assignAreas(tx, report.placeId);

  return { fields: ['location'], describe: `moved to ${location.lat}, ${location.lng}` };
}

async function markClosed(tx: Tx, report: PlaceReport): Promise<Fix> {
  await tx.update(places).set({ status: 'closed' }).where(eq(places.id, report.placeId));

  return { fields: ['status'], describe: 'marked closed' };
}

async function nothingToApply(): Promise<Fix> {
  return { fields: [], describe: 'accepted; make the change by hand' };
}

const FIXES: Record<
  Exclude<PlaceReport['issue'], 'duplicate'>,
  (tx: Tx, report: PlaceReport) => Promise<Fix>
> = {
  wrong_name: rename,
  wrong_category: recategorize,
  wrong_location: move,
  closed: markClosed,
  other: nothingToApply,
};

async function acceptFix(db: Db, report: PlaceReport) {
  const fix = await db.transaction(async (tx) => {
    const applied = await FIXES[report.issue as keyof typeof FIXES](tx, report);

    if (applied.fields.length) {
      await lock(tx, report.placeId, applied.fields);
      await recordCorrection(tx, report, applied.fields);
    }

    await tx.update(placeReports).set({ status: 'accepted' }).where(eq(placeReports.id, report.id));

    return applied;
  });

  return `${report.placeId} ${fix.describe}`;
}

async function acceptDuplicate(db: Db, report: PlaceReport, into: string | undefined) {
  if (!into) throw new ReviewError('A duplicate needs the place to keep: accept it into <place id>.');
  if (into === report.placeId) throw new ReviewError('Name the other place, not the reported one.');

  const [keep] = await db.select({ id: places.id }).from(places).where(eq(places.id, into));
  if (!keep) throw new ReviewError(`No place ${into}`);

  await db.transaction(async (tx) => {
    await tx.update(placeReports).set({ status: 'accepted' }).where(eq(placeReports.id, report.id));
    await mergePlaces(tx, into, report.placeId);
  });

  return `${report.placeId} merged into ${into}`;
}

// Returns what changed, in a few words.
export async function acceptReport(db: Db, reportId: string, into?: string) {
  const report = await findPending(db, reportId);

  if (report.issue === 'duplicate') return acceptDuplicate(db, report, into);

  return acceptFix(db, report);
}

export async function rejectReport(db: Db, reportId: string, reason: string) {
  if (!reason) throw new ReviewError('Give a reason; the sender sees it.');

  const rejected = await db
    .update(placeReports)
    .set({ status: 'rejected', reviewNote: reason })
    .where(and(eq(placeReports.id, reportId), eq(placeReports.status, 'pending')))
    .returning({ id: placeReports.id });

  if (!rejected.length) throw new ReviewError(`No pending report ${reportId}: it may already be decided.`);
}

export async function unlockField(db: Db, placeId: string, field: string | undefined) {
  if (!LOCKABLE_FIELDS.includes(field as LockableField)) {
    throw new ReviewError(`Unlock one of: ${LOCKABLE_FIELDS.join(', ')}`);
  }

  const updated = await db.execute<{ id: string }>(sql`
    UPDATE places SET locked_fields = array_remove(locked_fields, ${field}), updated_at = now()
    WHERE id = ${placeId} RETURNING id`);

  if (!updated.length) throw new ReviewError(`No place ${placeId}`);
}
