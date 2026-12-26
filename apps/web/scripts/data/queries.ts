// Real places of one kind near a city, nearest first. The hero map replays
// them as if the API had just answered.
import { type SQL, sql } from 'drizzle-orm';
import { published } from './coverage';
import { db } from './db';
import { kmToUnits, type Projection, toXY } from './projection';

type HeroQuery = { city: string; lat: number; lng: number; km: number; path: string; where: SQL };

const MAX_POINTS = 60;

const HERO_QUERIES: HeroQuery[] = [
  { city: 'Tamale', lat: 9.4008, lng: -0.8393, km: 25, path: '/v1/schools?level=shs', where: sql`category = 'education.school.shs'` },
  { city: 'Wa', lat: 10.0601, lng: -2.5099, km: 12, path: '/v1/mosques', where: sql`category = 'religion.mosque'` },
  {
    city: 'Bolgatanga',
    lat: 10.7856,
    lng: -0.8514,
    km: 15,
    path: '/v1/fuel-stations',
    where: sql`category = 'transport.fuel_station'`,
  },
  { city: 'Kumasi', lat: 6.6885, lng: -1.6244, km: 14, path: '/v1/hospitals', where: sql`category = 'health.hospital'` },
  { city: 'Ho', lat: 6.611, lng: 0.4708, km: 25, path: '/v1/emergency?type=police', where: sql`category = 'emergency.police'` },
  { city: 'Sunyani', lat: 7.3399, lng: -2.3268, km: 10, path: '/v1/banks', where: sql`category = 'finance.bank'` },
  { city: 'Accra', lat: 5.6037, lng: -0.187, km: 6, path: '/v1/atms', where: sql`category = 'finance.atm'` },
  {
    city: 'Takoradi',
    lat: 4.9016,
    lng: -1.7831,
    km: 10,
    path: '/v1/pharmacies',
    where: sql`category IN ('health.pharmacy', 'health.chemical_seller')`,
  },
  { city: 'Cape Coast', lat: 5.1053, lng: -1.2466, km: 9, path: '/v1/churches', where: sql`category = 'religion.church'` },
];

function nearestPlaces(query: HeroQuery) {
  return db.execute<{ lng: number; lat: number; total: number }>(sql`
    SELECT ST_X(p.location::geometry) AS lng, ST_Y(p.location::geometry) AS lat, count(*) OVER ()::int AS total
    FROM places p
    WHERE ${published} AND ${query.where}
      AND ST_DWithin(p.location, ST_MakePoint(${query.lng}, ${query.lat})::geography, ${query.km * 1000})
    ORDER BY p.location <-> ST_MakePoint(${query.lng}, ${query.lat})::geography
    LIMIT ${sql.raw(String(MAX_POINTS))}`);
}

async function replayQuery(projection: Projection, query: HeroQuery) {
  const rows = await nearestPlaces(query);

  return {
    city: query.city,
    path: query.path,
    km: query.km,
    at: toXY(projection, query.lng, query.lat),
    radius: kmToUnits(query.km),
    total: rows[0]?.total ?? 0,
    points: rows.map((row) => toXY(projection, row.lng, row.lat)),
  };
}

export const buildQueries = (projection: Projection) => Promise.all(HERO_QUERIES.map((query) => replayQuery(projection, query)));
