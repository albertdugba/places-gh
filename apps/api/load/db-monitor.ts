import { createDb } from '@placesgh/db';
import { sql } from 'drizzle-orm';

type Pressure = { connections: number; active: number; oldest_ms: number };

const POLL_MS = 1000;

export function monitorDatabase(url: string) {
  const { db, close } = createDb(url, { max: 1 });
  const samples: Pressure[] = [];

  async function poll() {
    const [row] = await db.execute<Pressure>(sql`
      SELECT count(*)::int AS connections, (count(*) FILTER (WHERE state = 'active'))::int AS active,
        COALESCE(max(extract(epoch FROM clock_timestamp() - query_start) * 1000) FILTER (WHERE state = 'active'), 0)::int AS oldest_ms
      FROM pg_stat_activity
      WHERE datname = current_database() AND backend_type = 'client backend' AND pid <> pg_backend_pid()`);
    samples.push(row!);
  }

  const timer = setInterval(() => poll().catch(() => {}), POLL_MS);

  return async () => {
    clearInterval(timer);
    await close();

    return {
      max_connections_used: Math.max(0, ...samples.map((sample) => sample.connections)),
      max_active: Math.max(0, ...samples.map((sample) => sample.active)),
      mean_active: Number((samples.reduce((sum, sample) => sum + sample.active, 0) / Math.max(1, samples.length)).toFixed(1)),
      longest_query_ms: Math.max(0, ...samples.map((sample) => sample.oldest_ms)),
    };
  };
}
