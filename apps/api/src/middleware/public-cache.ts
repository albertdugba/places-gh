import { createMiddleware } from 'hono/factory';

// Places data changes slowly, so CDNs keep successful GETs for maxAge and serve
// stale copies while refreshing. A data release purges the CDN cache.
export const publicCache = (maxAge = 300) =>
  createMiddleware(async (c, next) => {
    await next();

    // Never cache auth responses (sessions, OAuth) — they're per-user.
    const isAuth = c.req.path.startsWith('/v1/auth');
    const isCacheable = !isAuth && c.req.method === 'GET' && c.res.status === 200 && !c.res.headers.has('Cache-Control');

    if (isCacheable) {
      c.header('Cache-Control', `public, max-age=60, s-maxage=${maxAge}, stale-while-revalidate=86400`);
    }
  });
