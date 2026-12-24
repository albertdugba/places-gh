import { categories, getCategory, isInCategory } from '@placesgh/categories';
import { decodeCursor, encodeCursor } from '../../lib/cursor';
import { normalizeDigitalAddress } from '../../lib/digital-address';
import { apiError } from '../../lib/errors';
import { requireArea } from '../areas/service';
import { toPlace, toPlaceDetail } from './mappers';
import * as repo from './repository';

export type CommonQuery = {
  q?: string;
  near?: string;
  radius: number;
  region?: string;
  district?: string;
  locality?: string;
  neighbourhood?: string;
  digital_address?: string;
  min_confidence?: number;
  has_image?: boolean;
  include_unverified: boolean;
  updated_since?: string;
  limit: number;
  cursor?: string;
};

const GHANA_BOUNDS = { minLat: 4.5, maxLat: 11.5, minLng: -3.5, maxLng: 1.5 };

const isInsideGhana = (lat: number, lng: number) =>
  lat >= GHANA_BOUNDS.minLat &&
  lat <= GHANA_BOUNDS.maxLat &&
  lng >= GHANA_BOUNDS.minLng &&
  lng <= GHANA_BOUNDS.maxLng;

function parseNear(near: string | undefined, radius: number): repo.Near | undefined {
  if (!near) return undefined;

  const [lat, lng] = near.split(',').map((value) => Number(value.trim())) as [number, number];

  if (!isInsideGhana(lat, lng)) {
    throw apiError(
      400,
      'bad_request',
      `near=${near} is outside Ghana. Use "lat,lng" (latitude first), e.g. near=5.6037,-0.1870.`,
    );
  }

  return { lat, lng, radius };
}

function assertKnownCategory(category: string | undefined) {
  const isKnown =
    !category || getCategory(category) || categories.some((known) => isInCategory(known.id, category));

  if (!isKnown) throw apiError(400, 'bad_request', `Unknown category "${category}". See GET /v1/categories.`);
}

async function assertLocalitiesExist(ids: (string | undefined)[]) {
  for (const id of ids) {
    if (id && !(await repo.localityExists(id))) {
      throw apiError(400, 'bad_request', `Unknown locality "${id}". See GET /v1/localities.`);
    }
  }
}

async function resolveAreaFilters(query: CommonQuery) {
  await assertLocalitiesExist([query.locality, query.neighbourhood]);

  return {
    regionId: query.region ? await requireArea('region', query.region) : undefined,
    districtId: query.district ? await requireArea('district', query.district) : undefined,
    localityId: query.locality,
    neighbourhoodId: query.neighbourhood,
  };
}

async function buildFilters(query: CommonQuery, extra: repo.PlaceFilters): Promise<repo.PlaceFilters> {
  return {
    ...extra,
    ...(await resolveAreaFilters(query)),
    updatedSince: query.updated_since ? new Date(query.updated_since) : undefined,
    minConfidence: query.min_confidence,
    hasImage: query.has_image || undefined,
    includeUnverified: query.include_unverified,
    digitalAddress: normalizeDigitalAddress(query.digital_address),
  };
}

// near and q return the best `limit` matches; only plain listing pages. One
// extra row is fetched to tell whether there's another page.
export async function find(query: CommonQuery, extra: repo.PlaceFilters = {}) {
  assertKnownCategory(extra.category);

  const near = parseNear(query.near, query.radius);
  const filters = await buildFilters(query, extra);
  const paginated = !near && !query.q;

  const rows = await repo.findPlaces(filters, {
    near,
    q: query.q,
    afterId: paginated ? decodeCursor(query.cursor) : undefined,
    limit: query.limit + 1,
  });

  const page = rows.slice(0, query.limit);
  const hasMore = paginated && rows.length > query.limit;

  return { data: page.map(toPlace), next_cursor: hasMore ? encodeCursor(page.at(-1)!.id) : null };
}

export async function get(id: string, includeUnverified = false) {
  const place = await repo.getPlace(id, includeUnverified);

  if (!place) throw apiError(404, 'not_found', `No place with id ${id}`);

  return toPlaceDetail(place);
}
