// Counters live in Redis so every instance shares them. If Redis is down,
// rate-limiter-flexible falls back to the in-memory insurance limiter instead
// of failing requests. A valid API key is limited per key at its tier's budget;
// keyless traffic falls back to per-IP at the lower keyless budget, so holding a
// key is a tangible uplift even during the grace window.
import { createMiddleware } from 'hono/factory';
import { Redis } from 'ioredis';
import { RateLimiterMemory, RateLimiterRedis, RateLimiterRes } from 'rate-limiter-flexible';
import { env } from '../env';
import { clientIp } from '../lib/client-ip';
import { errorBody } from '../lib/errors';
import type { Tier } from './require-api-key';

const DURATION_S = 60;

// Per-minute budgets. Keyless (no key) uses the existing knob so it stays
// configurable; a key lifts you to the free budget. demo is the website's own
// origin-locked key. No paid tier — this is an open project.
const PER_MINUTE: Record<Tier | 'keyless', number> = {
  keyless: env.RATE_LIMIT_PER_MINUTE,
  demo: 30,
  free: 120,
};

export const redis = env.REDIS_URL
  ? new Redis(env.REDIS_URL, { enableOfflineQueue: false, maxRetriesPerRequest: 1, lazyConnect: false })
  : null;

// ioredis reconnects on its own and the insurance limiter covers the gap.
redis?.on('error', () => {});

function makeLimiter(name: string, points: number) {
  const prefix = `rl:${name}`;
  const memory = new RateLimiterMemory({ keyPrefix: prefix, points, duration: DURATION_S });
  return redis
    ? new RateLimiterRedis({ storeClient: redis, keyPrefix: prefix, points, duration: DURATION_S, insuranceLimiter: memory })
    : memory;
}

const limiters: Record<Tier | 'keyless', ReturnType<typeof makeLimiter>> = {
  keyless: makeLimiter('keyless', PER_MINUTE.keyless),
  demo: makeLimiter('demo', PER_MINUTE.demo),
  free: makeLimiter('free', PER_MINUTE.free),
};

const seconds = (ms: number) => String(Math.ceil(ms / 1000));

function budgetHeaders(points: number, result: RateLimiterRes) {
  return {
    'RateLimit-Limit': String(points),
    'RateLimit-Remaining': String(Math.max(0, result.remainingPoints)),
    'RateLimit-Reset': seconds(result.msBeforeNext),
  };
}

export const rateLimit = () =>
  createMiddleware(async (c, next) => {
    const apiKey = c.get('apiKey');
    const tier: Tier | 'keyless' = apiKey?.tier ?? 'keyless';
    const points = PER_MINUTE[tier];
    const identity = apiKey ? `key:${apiKey.id}` : `ip:${clientIp(c)}`;

    try {
      const result = await limiters[tier].consume(identity);

      await next();

      for (const [name, value] of Object.entries(budgetHeaders(points, result))) c.res.headers.set(name, value);
    } catch (error) {
      if (!(error instanceof RateLimiterRes)) throw error;

      for (const [name, value] of Object.entries(budgetHeaders(points, error))) c.header(name, value);
      c.header('Retry-After', seconds(error.msBeforeNext));

      return errorBody(c, 429, 'rate_limited', `Too many requests: at most ${points} a minute. Try again shortly.`);
    }
  });
