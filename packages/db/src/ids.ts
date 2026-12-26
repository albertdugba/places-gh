import { randomBytes } from 'node:crypto';

const CROCKFORD_BASE32 = '0123456789abcdefghjkmnpqrstvwxyz';
const ID_LENGTH = 12;

export function randomId(length: number): string {
  let id = '';

  for (const byte of randomBytes(length)) {
    id += CROCKFORD_BASE32[byte % 32];
  }

  return id;
}

const idWithPrefix = (prefix: string) => () => `${prefix}_${randomId(ID_LENGTH)}`;

export const newPlaceId = idWithPrefix('gh_pl');
export const newDistrictId = idWithPrefix('gh_ds');
export const newLocalityId = idWithPrefix('gh_lc');
export const newReportId = idWithPrefix('gh_rp');
export const newSuggestionId = idWithPrefix('gh_sg');
export const newRunId = idWithPrefix('gh_run');
