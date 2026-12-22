import { sql } from 'drizzle-orm';
import { db } from './db';

type Counts = Record<string, number>;

async function totals() {
  const [row] = await db.execute<Counts & { places: number }>(sql`
  SELECT
    (SELECT count(*)::int FROM places WHERE status = 'active') AS places,
    (SELECT count(*)::int FROM places WHERE status = 'active' AND category LIKE 'education%') AS schools,
    (SELECT count(*)::int FROM places WHERE status = 'active' AND category = 'religion.church') AS churches,
    (SELECT count(*)::int FROM places WHERE status = 'active' AND category = 'religion.mosque') AS mosques,
    (SELECT count(*)::int FROM places WHERE status = 'active' AND category IN ('finance.bank', 'finance.atm', 'finance.forex_bureau')) AS banking,
    (SELECT count(*)::int FROM places WHERE status = 'active' AND category LIKE 'health.%') AS health,
    (SELECT count(*)::int FROM places WHERE status = 'active' AND category ~ '^(emergency|government|justice)\.') AS public,
    (SELECT count(*)::int FROM places WHERE status = 'active' AND category LIKE 'tourism.%') AS tourism,
    (SELECT count(*)::int FROM places WHERE status = 'active' AND category LIKE 'telecom.%') AS telecom,
    (SELECT count(*)::int FROM places WHERE status = 'active' AND category LIKE 'shopping.%') AS shopping,
    (SELECT count(*)::int FROM admin_areas WHERE level = 'region') AS regions,
    (SELECT count(*)::int FROM admin_areas WHERE level = 'district' AND valid_to IS NULL) AS districts,
    (SELECT count(*)::int FROM localities) AS localities`);

  return row!;
}

// The hero strip turns through these under each total.
async function parts() {
  const [row] = await db.execute<Counts>(sql`
  SELECT
    count(*) FILTER (WHERE category = 'education.school.shs')::int AS shs,
    count(*) FILTER (WHERE category LIKE 'education.university%')::int AS universities,
    count(*) FILTER (WHERE category = 'finance.bank')::int AS banks,
    count(*) FILTER (WHERE category = 'finance.atm')::int AS atms,
    count(*) FILTER (WHERE category = 'health.hospital')::int AS hospitals,
    count(*) FILTER (WHERE category = 'health.pharmacy')::int AS pharmacies,
    count(*) FILTER (WHERE category = 'emergency.police')::int AS police,
    count(*) FILTER (WHERE category = 'justice.court')::int AS courts,
    count(*) FILTER (WHERE category = 'tourism.hotel')::int AS hotels,
    count(*) FILTER (WHERE category = 'tourism.heritage')::int AS heritage
  FROM places WHERE status = 'active'`);

  return row;
}

export async function buildStats() {
  return { ...(await totals()), parts: await parts(), generated_at: new Date().toISOString() };
}
