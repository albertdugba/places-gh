import { normalizeDigitalAddress } from '../../lib/digital-address';
import { apiError } from '../../lib/errors';
import { postSuggestion } from '../review/publish';
import { toNewSuggestion, toSuggestion } from './mappers';
import * as repo from './repository';
import type { SuggestionInput } from './schemas';

export const DAILY_LIMIT = 20;

async function assertUnderDailyLimit(clientHash: string) {
  if ((await repo.countRecentFrom(clientHash)) >= DAILY_LIMIT) {
    throw apiError(429, 'rate_limited', `At most ${DAILY_LIMIT} suggestions a day. Thank you!`);
  }
}

async function assertInGhana(lat: number, lng: number) {
  if (!(await repo.isInGhana(lat, lng))) {
    throw apiError(400, 'bad_request', 'location: that point is not in Ghana');
  }
}

export async function submit(input: SuggestionInput, clientHash: string) {
  const { lat, lng } = input.location;

  await assertUnderDailyLimit(clientHash);
  await assertInGhana(lat, lng);

  const duplicates = await repo.possibleDuplicates(input.name, input.category, lat, lng);

  const row = await repo.create({
    name: input.name,
    category: input.category,
    lat,
    lng,
    digitalAddress: normalizeDigitalAddress(input.digital_address) ?? null,
    basis: input.basis,
    note: input.note || null,
    contributorName: input.contributor_name || null,
    clientHash,
  });

  postSuggestion(row.id);

  return toNewSuggestion(row, input, duplicates);
}

export async function check(query: { name: string; category?: string; lat: number; lng: number }) {
  return { data: await repo.possibleDuplicates(query.name, query.category ?? '', query.lat, query.lng) };
}

export async function get(id: string) {
  const row = await repo.get(id);

  if (!row) throw apiError(404, 'not_found', 'No suggestion with that id');

  return toSuggestion(row);
}
