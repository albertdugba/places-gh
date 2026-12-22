import { createRoute } from '@hono/zod-openapi';
import { json } from '../../lib/responses';
import { createRouter } from '../../lib/router';
import { StatsSchema } from './schemas';
import * as service from './service';

const CACHE_FOR_AN_HOUR = 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400';

const route = createRoute({
  method: 'get',
  path: '/',
  tags: ['Categories and coverage'],
  summary: 'Coverage statistics',
  description: 'How many places, by category and region. Shows where data is thin.',
  responses: { 200: json(StatsSchema, 'Statistics') },
});

export const statsRoutes = createRouter().openapi(route, async (c) => {
  const body = await service.stats();
  c.header('Cache-Control', CACHE_FOR_AN_HOUR);

  return c.json(body, 200);
});
