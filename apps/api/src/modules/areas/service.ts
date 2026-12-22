import { decodeCursor, encodeCursor } from '../../lib/cursor';
import { apiError } from '../../lib/errors';
import { toDistrict, toLocality, toRegion, toWhere } from './mappers';
import * as repo from './repository';

type DistrictsQuery = {
  region?: string;
  type?: repo.AssemblyType;
  q?: string;
  include?: 'boundary';
};

type LocalitiesQuery = {
  q?: string;
  type?: repo.LocalityType;
  region?: string;
  district?: string;
  limit: number;
  cursor?: string;
};

const LIST_ENDPOINT = { region: 'GET /v1/regions', district: 'GET /v1/districts' };

// Turns an id or slug into an id, or fails with a helpful 400 or 404.
export async function requireArea(level: repo.AreaLevel, key: string, status: 400 | 404 = 400) {
  const id = await repo.resolveArea(level, key);

  if (!id) {
    const code = status === 404 ? 'not_found' : 'bad_request';
    throw apiError(status, code, `Unknown ${level} "${key}". See ${LIST_ENDPOINT[level]}.`);
  }

  return id;
}

const optionalArea = (level: repo.AreaLevel, key: string | undefined) =>
  key ? requireArea(level, key) : undefined;

export async function regions() {
  const rows = await repo.listRegions();

  return { data: rows.map(toRegion) };
}

export async function districts(query: DistrictsQuery) {
  const rows = await repo.listDistricts({
    regionId: await optionalArea('region', query.region),
    type: query.type,
    q: query.q,
    withBoundary: query.include === 'boundary',
  });

  return { data: rows.map(toDistrict) };
}

export async function district(key: string, include?: 'boundary') {
  const id = await requireArea('district', key, 404);
  const row = await repo.getDistrict(id, include === 'boundary');

  return toDistrict(row!);
}

// A name search returns the best matches; only plain listing pages.
export async function localities(query: LocalitiesQuery) {
  const regionId = await optionalArea('region', query.region);
  const districtId = await optionalArea('district', query.district);
  const afterId = query.q ? undefined : decodeCursor(query.cursor, 'gh_lc_');

  const rows = await repo.listLocalities(
    { q: query.q, type: query.type, regionId, districtId },
    afterId,
    query.limit + 1,
  );

  const page = rows.slice(0, query.limit);
  const hasMore = !query.q && rows.length > query.limit;

  return { data: page.map(toLocality), next_cursor: hasMore ? encodeCursor(page.at(-1)!.id) : null };
}

export async function locality(id: string) {
  const row = await repo.getLocality(id);

  if (!row) throw apiError(404, 'not_found', `No locality with id ${id}`);

  return toLocality(row);
}

export async function where(lat: number, lng: number) {
  return toWhere(lat, lng, await repo.whereIs(lat, lng));
}
