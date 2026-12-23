import type * as repo from './repository';

type ReportRow = NonNullable<Awaited<ReturnType<typeof repo.get>>>;

export const toReport = (row: ReportRow) => ({
  id: row.id,
  place_id: row.placeId,
  issue: row.issue,
  status: row.status,
  review_note: row.reviewNote,
  created_at: row.createdAt.toISOString(),
});
