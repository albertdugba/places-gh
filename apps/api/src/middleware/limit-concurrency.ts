import { createMiddleware } from 'hono/factory';
import { overloadedBody } from '../lib/errors';

let inFlight = 0;

export const requestsInFlight = () => inFlight;

/**
 * Rate limits are per client, so they don't cap the total. Past this many requests at once, waiting for a database
 * connection takes longer than clients do; a quick 503 keeps the rest fast and lets the API recover.
 */
export const limitConcurrency = (max: number) =>
  createMiddleware(async (c, next) => {
    if (inFlight >= max) return overloadedBody(c);

    inFlight++;

    try {
      await next();
    } finally {
      inFlight--;
    }
  });
