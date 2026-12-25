import { createMiddleware } from 'hono/factory';

export const publicCache = (maxAge = 300) =>
  createMiddleware(async (c, next) => {
    await next();

    const isAuth = c.req.path.startsWith('/v1/auth');
    const isCacheable = !isAuth && c.req.method === 'GET' && c.res.status === 200 && !c.res.headers.has('Cache-Control');

    if (isCacheable) {
      c.header('Cache-Control', `public, max-age=60, s-maxage=${maxAge}, stale-while-revalidate=86400`);
    }
  });
