// Real places of one kind near a city, nearest first. The hero map replays
// them as if the API had just answered.
import { type SQL, sql } from 'drizzle-orm';
import { db } from './db';
import { kmToUnits, type Projection, toXY } from './projection';

type HeroQuery = { city: string; lat: number; lng: number; km: number; path: string; where: SQL };

const MAX_POINTS = 60;

const HERO_QUERIES: HeroQuery[] = [
  {
    city: 'Kumasi',
    lat: 6.6885,
    lng: -1.6244,
    km: 14,
    path: '/v1/hospitals',
    where: sql`category = 'health.hospital'`,
  },
  { city: 'Accra', lat: 5.6037, lng: -0.187, km: 6, path: '/v1/atms', where: sql`category = 'finance.atm'` },
  {
    city: 'Tamale',
    lat: 9.4008,
    lng: -0.8393,
    km: 25,
    path: '/v1/schools?level=shs',
    where: sql`category = 'education.school.shs'`,
  },
  {
    city: 'Cape Coast',
    lat: 5.1053,
    lng: -1.2466,
    km: 9,
    path: '/v1/churches',
    where: sql`category = 'religion.church'`,
  },
  {
    city: 'Ho',
    lat: 6.611,
    lng: 0.4708,
    km: 25,
    path: '/v1/emergency?type=police',
    where: sql`category = 'emergency.police'`,
  },
  {
    city: 'Takoradi',
    lat: 4.9016,
    lng: -1.7831,
    km: 10,
    path: '/v1/pharmacies',
    where: sql`category IN ('health.pharmacy', 'health.chemical_seller')`,
  },
  {
    city: 'Wa',
    lat: 10.0601,
    lng: -2.5099,
    km: 12,
    path: '/v1/mosques',
    where: sql`category = 'religion.mosque'`,
  },
  {
    city: 'Elmina',
    lat: 5.0847,
    lng: -1.3509,
    km: 40,
    path: '/v1/tourism?type=heritage',
    where: sql`category = 'tourism.heritage'`,
  },
];

function nearestPlaces(query: HeroQuery) {
  return db.execute<{ lng: number; lat: number; total: number }>(sql`
    SELECT ST_X(location::geometry) AS lng, ST_Y(location::geometry) AS lat, count(*) OVER ()::int AS total
    FROM places
    WHERE status = 'active' AND ${query.where}
      AND ST_DWithin(location, ST_MakePoint(${query.lng}, ${query.lat})::geography, ${query.km * 1000})
    ORDER BY location <-> ST_MakePoint(${query.lng}, ${query.lat})::geography
    LIMIT ${sql.raw(String(MAX_POINTS))}`);
}

const withNear = (query: HeroQuery) =>
  `${query.path}${query.path.includes('?') ? '&' : '?'}near=${query.lat},${query.lng}`;

async function replayQuery(projection: Projection, query: HeroQuery) {
  const rows = await nearestPlaces(query);

  return {
    city: query.city,
    path: withNear(query),
    at: toXY(projection, query.lng, query.lat),
    radius: kmToUnits(query.km),
    total: rows[0]?.total ?? 0,
    points: rows.map((row) => toXY(projection, row.lng, row.lat)),
  };
}

export const buildQueries = (projection: Projection) =>
  Promise.all(HERO_QUERIES.map((query) => replayQuery(projection, query)));
