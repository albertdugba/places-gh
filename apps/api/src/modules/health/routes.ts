import { sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { db } from '../../lib/db';
import { withTimeout } from '../../lib/with-timeout';

const DATABASE_TIMEOUT_MS = 2000;

const pingDatabase = async () => db.execute(sql`select 1`);

/**
 * `/health` says whether the API can answer; `/health/live` only whether the process runs, so a database outage
 * doesn't get healthy containers restarted.
 */
export const healthRoutes = new Hono()
  .get('/live', (c) => c.json({ status: 'ok' }))
  .get('/', async (c) => {
    try {
      await withTimeout(pingDatabase(), DATABASE_TIMEOUT_MS);
      return c.json({ status: 'ok', database: 'ok' });
    } catch {
      return c.json({ status: 'degraded', database: 'unreachable' }, 503);
    }
  });
