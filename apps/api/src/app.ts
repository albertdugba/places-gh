import type { OpenAPIHono } from '@hono/zod-openapi';
import type { Context } from 'hono';
import { cors } from 'hono/cors';
import { etag } from 'hono/etag';
import { HTTPException } from 'hono/http-exception';
import { logger } from 'hono/logger';
import { requestId } from 'hono/request-id';
import { secureHeaders } from 'hono/secure-headers';
import { env, PUBLIC_API_URL } from './env';
import { auth } from './lib/auth';
import { API_DESCRIPTION, API_TAG_GROUPS, API_TAGS } from './lib/docs';
import { docsPage } from './lib/docs-route';
import { errorBody } from './lib/errors';
import { createRouter } from './lib/router';
import { memoryCache } from './middleware/memory-cache';
import { publicCache } from './middleware/public-cache';
import { rateLimit } from './middleware/rate-limit';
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

// Auth routes echo the website origin and allow credentials so the session cookie
// rides cross-origin; public reads keep wildcard CORS so CDNs can cache them.
const WEB_ORIGINS = [env.WEB_ORIGIN, 'http://localhost:4321'].filter(Boolean) as string[];
// Browser clients should be able to read their budget and the key-deprecation notice.
const publicCors = cors({
  exposeHeaders: ['RateLimit-Limit', 'RateLimit-Remaining', 'RateLimit-Reset', 'Retry-After', 'X-Api-Key-Warning'],
});
const authCors = cors({ origin: WEB_ORIGINS, credentials: true });

// Order matters: the request id comes first so every log line and error carries it.
function useMiddleware(app: Router) {
  app.use(requestId());
  app.use(logger());
  app.use(secureHeaders());
  app.use('/v1/*', (c, next) => (c.req.path.startsWith('/v1/auth') ? authCors(c, next) : publicCors(c, next)));
  // The key gate runs before the limiter so it can tier by key; auth routes are exempt.
  app.use('/v1/*', (c, next) => (c.req.path.startsWith('/v1/auth') ? next() : requireApiKey()(c, next)));
  app.use('/v1/*', rateLimit());
  // Auth responses carry per-user session and key data: never cached, never conditional.
  app.use('/v1/auth/*', async (c, next) => {
    await next();
    c.header('Cache-Control', 'no-store');
  });
  app.use('/v1/*', (c, next) => (c.req.path.startsWith('/v1/auth') ? next() : etag()(c, next)));
  app.use('/v1/*', publicCache());

  for (const path of MEMORY_CACHED_PATHS) app.use(path, memoryCache());
}

function useRoutes(app: Router) {
  // better-auth owns everything under /v1/auth (GitHub OAuth, sessions, API keys).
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
  app.doc31('/openapi.json', {
    openapi: '3.1.0',
    info: {
      title: 'PlacesGH API',
      version: '0.1.0',
      description: API_DESCRIPTION,
      license: { name: 'MIT (code), ODbL (OpenStreetMap-derived data)' },
    },
    servers: [{ url: PUBLIC_API_URL }],
    tags: API_TAGS,
    'x-tagGroups': API_TAG_GROUPS,
  });

  app.get('/docs', docsPage());
  app.get('/', (c) => c.redirect('/docs'));
}

function handleError(error: Error, c: Context) {
  if (error instanceof HTTPException) return error.getResponse();

  console.error(`[${c.get('requestId')}]`, error);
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
