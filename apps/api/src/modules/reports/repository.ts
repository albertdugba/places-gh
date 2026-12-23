import { newReportId, placeReports, places } from '@placesgh/db';
import { eq, sql } from 'drizzle-orm';
import { db } from '../../lib/db';
import type { ReportInput } from './schemas';

const reportColumns = {
  id: placeReports.id,
  placeId: placeReports.placeId,
  issue: placeReports.issue,
  status: placeReports.status,
  reviewNote: placeReports.reviewNote,
  createdAt: placeReports.createdAt,
};

export async function placeExists(placeId: string): Promise<boolean> {
  const [row] = await db.select({ id: places.id }).from(places).where(eq(places.id, placeId));

  return !!row;
}

export async function countRecentFrom(clientHash: string): Promise<number> {
  const [row] = await db.execute<{ n: number }>(sql`
    SELECT count(*)::int AS n FROM place_reports
    WHERE client_hash = ${clientHash} AND created_at > now() - interval '24 hours'`);

  return row?.n ?? 0;
}

export async function create(placeId: string, input: ReportInput, clientHash: string) {
  const [row] = await db
    .insert(placeReports)
    .values({
      id: newReportId(),
      placeId,
      issue: input.issue,
      proposedName: input.name ?? null,
      proposedCategory: input.category ?? null,
      proposedLocation: input.location ?? null,
      note: input.note || null,
      clientHash,
    })
    .returning(reportColumns);

  return row!;
}

export async function get(id: string) {
  const [row] = await db.select(reportColumns).from(placeReports).where(eq(placeReports.id, id));

  return row;
}
