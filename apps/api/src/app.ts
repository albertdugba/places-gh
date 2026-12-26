import type { OpenAPIHono } from '@hono/zod-openapi';
import type { Context } from 'hono';
import { cors } from 'hono/cors';
import { etag } from 'hono/etag';
import { HTTPException } from 'hono/http-exception';
import { requestId } from 'hono/request-id';
import { secureHeaders } from 'hono/secure-headers';
import { env, PUBLIC_API_URL } from './env';
import { auth } from './lib/auth';
import { FAVICON_SVG } from './lib/brand';
import { API_DESCRIPTION, API_TAG_GROUPS, API_TAGS } from './lib/docs';
import { docsPage } from './lib/docs-route';
import { errorBody, overloadedBody } from './lib/errors';
import { createRouter } from './lib/router';
import { isStatementTimeout } from './lib/statement-timeout';
import { limitConcurrency } from './middleware/limit-concurrency';
import { memoryCache } from './middleware/memory-cache';
import { publicCache } from './middleware/public-cache';
import { rateLimit } from './middleware/rate-limit';
import { requestLog } from './middleware/request-log';
import { requireApiKey } from './middleware/require-api-key';
import { areasRoutes } from './modules/areas/routes';
import { categoriesRoutes } from './modules/categories/routes';
import { collectionsRoutes } from './modules/collections/routes';
import { healthRoutes } from './modules/health/routes';
import { placesRoutes } from './modules/places/routes';
import { reportsRoutes } from './modules/reports/routes';
import { webhookRoutes } from './modules/review/webhook';
import { statsRoutes } from './modules/stats/routes';
import { suggestionsRoutes } from './modules/suggestions/routes';

type Router = OpenAPIHono;

const MEMORY_CACHED_PATHS = [
  '/v1/categories',
  '/v1/categories/*',
  '/v1/stats',
  '/v1/regions',
  '/v1/regions/*',
  '/v1/districts',
  '/v1/districts/*',
];

const WEB_ORIGINS = [env.WEB_ORIGIN, 'http://localhost:4321'].filter(Boolean) as string[];
const publicCors = cors({
  exposeHeaders: ['RateLimit-Limit', 'RateLimit-Remaining', 'RateLimit-Reset', 'Retry-After', 'X-Api-Key-Warning'],
});
const authCors = cors({ origin: WEB_ORIGINS, credentials: true });

function useMiddleware(app: Router) {
  app.use(requestId());
  app.use(requestLog());
  app.use(secureHeaders({ referrerPolicy: 'strict-origin-when-cross-origin' }));
  app.use('/v1/*', (c, next) => (c.req.path.startsWith('/v1/auth') ? authCors(c, next) : publicCors(c, next)));
  app.use('/v1/*', (c, next) => (c.req.path.startsWith('/v1/auth') ? next() : requireApiKey()(c, next)));
  app.use('/v1/*', rateLimit());
  app.use('/v1/auth/*', async (c, next) => {
    await next();
    c.header('Cache-Control', 'no-store');
  });
  app.use('/v1/*', (c, next) => (c.req.path.startsWith('/v1/auth') ? next() : etag()(c, next)));
  app.use('/v1/*', publicCache());

  for (const path of MEMORY_CACHED_PATHS) app.use(path, memoryCache());
  app.use('/v1/*', limitConcurrency(env.MAX_CONCURRENT_REQUESTS));
}

function useRoutes(app: Router) {
  app.on(['GET', 'POST'], '/v1/auth/*', (c) => auth.handler(c.req.raw));

  app.route('/health', healthRoutes);
  app.route('/webhooks', webhookRoutes);
  app.route('/v1', collectionsRoutes);
  app.route('/v1/places', placesRoutes);
  app.route('/v1/categories', categoriesRoutes);
  app.route('/v1/stats', statsRoutes);
  app.route('/v1/suggestions', suggestionsRoutes);
  app.route('/v1', reportsRoutes);
  app.route('/v1', areasRoutes);
}

function useDocs(app: Router) {
  app.openAPIRegistry.registerComponent('securitySchemes', 'ApiKey', {
    type: 'http',
    scheme: 'bearer',
    description:
      'Send your key as `Authorization: Bearer <key>`. These docs are pre-filled with a shared, rate-limited demo key that works only from this page — create your own at https://placesgh.dev/keys.',
  });

  app.doc31('/openapi.json', {
    openapi: '3.1.0',
    info: {
      title: 'PlacesGH API',
      version: '0.1.0',
      description: API_DESCRIPTION,
      license: { name: 'MIT (code), ODbL (OpenStreetMap-derived data)' },
    },
    servers: [{ url: PUBLIC_API_URL }],
    security: [{ ApiKey: [] }],
    tags: API_TAGS,
    'x-tagGroups': API_TAG_GROUPS,
  });

  app.get('/favicon.svg', (c) => {
    c.header('Content-Type', 'image/svg+xml');
    c.header('Cache-Control', 'public, max-age=86400');
    return c.body(FAVICON_SVG);
  });
  app.get('/docs', docsPage());
  app.get('/', (c) => c.redirect('/docs'));
}

function handleError(error: Error, c: Context) {
  if (error instanceof HTTPException) return error.getResponse();

  console.error(`[${c.get('requestId')}]`, error);

  if (isStatementTimeout(error)) return overloadedBody(c);

  return errorBody(c, 500, 'internal_error', `Something went wrong (request ${c.get('requestId')})`);
}

export function createApp() {
  const app = createRouter();

  useMiddleware(app);
  useRoutes(app);
  useDocs(app);

  app.notFound((c) => errorBody(c, 404, 'not_found', `No route for ${c.req.method} ${c.req.path}`));
  app.onError(handleError);

  return app;
}

export type App = ReturnType<typeof createApp>;
