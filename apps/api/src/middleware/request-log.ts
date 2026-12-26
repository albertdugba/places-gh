import { createMiddleware } from 'hono/factory';
import { requestsInFlight } from './limit-concurrency';

/** One JSON line per request. Query values stay out: near and q say where someone is and what they are looking for. */
export const requestLog = () =>
  createMiddleware(async (c, next) => {
    const startedAt = performance.now();

    await next();

    console.log(
      JSON.stringify({
        id: c.get('requestId'),
        method: c.req.method,
        path: c.req.path,
        params: Object.keys(c.req.query()),
        status: c.res.status,
        ms: Math.round(performance.now() - startedAt),
        in_flight: requestsInFlight(),
      }),
    );
  });
