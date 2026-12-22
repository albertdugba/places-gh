// Real places near real points, for the collection cards.
import { type SQL, sql } from 'drizzle-orm';
import { db } from './db';

type Sample = {
  name: string;
  denomination: string | null;
  ownership: string | null;
  operator: string | null;
  category: string;
  area: string;
  distance_m: number;
};

const SAMPLES_PER_CARD = 3;

function nearest(where: SQL, lng: number, lat: number) {
  return db.execute<Sample>(sql`
    SELECT p.name, p.category,
      p.attributes->>'denomination' AS denomination,
      p.attributes->>'ownership' AS ownership,
      nullif(coalesce(p.attributes->>'operator', p.attributes->>'brand'), '') AS operator,
      coalesce(nb.name, lc.name, '') AS area,
      round(ST_Distance(p.location, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography))::int AS distance_m
    FROM places p
    LEFT JOIN localities lc ON lc.id = p.locality_id
    LEFT JOIN localities nb ON nb.id = p.neighbourhood_id
    WHERE p.status = 'active' AND ${where} AND p.name !~* '^(atm|bank|church|mosque|school)$'
    ORDER BY p.location <-> ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography
    LIMIT ${SAMPLES_PER_CARD}`);
}

type Card = { near: string; where: SQL; lng: number; lat: number };

const CARDS: Record<string, Card> = {
  schools: { near: 'Kumasi', where: sql`p.category = 'education.school.shs'`, lng: -1.6244, lat: 6.6885 },
  churches: {
    near: 'Osu, Accra',
    where: sql`p.category = 'religion.church' AND p.attributes ? 'denomination'`,
    lng: -0.1795,
    lat: 5.556,
  },
  mosques: { near: 'Tamale', where: sql`p.category = 'religion.mosque'`, lng: -0.8393, lat: 9.4008 },
  banks: { near: 'Adum, Kumasi', where: sql`p.category = 'finance.bank'`, lng: -1.623, lat: 6.692 },
  atms: { near: 'Accra Mall', where: sql`p.category = 'finance.atm'`, lng: -0.1735, lat: 5.6216 },
  hospitals: { near: 'Adum, Kumasi', where: sql`p.category = 'health.hospital'`, lng: -1.623, lat: 6.692 },
  public: { near: 'central Accra', where: sql`p.category = 'emergency.police'`, lng: -0.187, lat: 5.6037 },
};

async function buildCard([id, card]: [string, Card]) {
  return [id, { near: card.near, rows: await nearest(card.where, card.lng, card.lat) }] as const;
}

export async function buildSamples() {
  const cards = await Promise.all(Object.entries(CARDS).map(buildCard));

  return { ...Object.fromEntries(cards), where: { near: '5.6378, -0.1715' } };
}
