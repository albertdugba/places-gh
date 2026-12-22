import { sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { db } from '../../lib/db';

export const healthRoutes = new Hono().get('/', async (c) => {
  try {
    await db.execute(sql`select 1`);
    return c.json({ status: 'ok', database: 'ok' });
  } catch {
    return c.json({ status: 'degraded', database: 'unreachable' }, 503);
  }
});
