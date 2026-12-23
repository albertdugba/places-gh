import { apiError } from '../../lib/errors';
import { postReport } from '../review/publish';
import { isInGhana } from '../suggestions/repository';
import { toReport } from './mappers';
import * as repo from './repository';
import type { ReportInput } from './schemas';

export const DAILY_LIMIT = 20;

async function assertUnderDailyLimit(clientHash: string) {
  if ((await repo.countRecentFrom(clientHash)) >= DAILY_LIMIT) {
    throw apiError(429, 'rate_limited', `At most ${DAILY_LIMIT} reports a day. Thank you!`);
  }
}

export async function submit(placeId: string, input: ReportInput, clientHash: string) {
  if (!(await repo.placeExists(placeId))) throw apiError(404, 'not_found', 'No place with that id');

  await assertUnderDailyLimit(clientHash);

  if (input.location && !(await isInGhana(input.location.lat, input.location.lng))) {
    throw apiError(400, 'bad_request', 'location: that point is not in Ghana');
  }

  const row = await repo.create(placeId, input, clientHash);
  postReport(row.id);

  return toReport(row);
}

export async function get(id: string) {
  const row = await repo.get(id);

  if (!row) throw apiError(404, 'not_found', 'No report with that id');

  return toReport(row);
}
