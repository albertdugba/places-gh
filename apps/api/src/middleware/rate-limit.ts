// Counters live in Redis so every instance shares them. If Redis is down,
// rate-limiter-flexible falls back to the in-memory insurance limiter instead
// of failing requests. Two ceilings apply: a per-minute burst and a per-day
// total. A valid API key is counted per key at its tier's budget; keyless
// traffic falls back to per-IP at the lower keyless budget, so holding a key is
// a tangible uplift even during the grace window.
import { createMiddleware } from 'hono/factory';
import { Redis } from 'ioredis';
import { RateLimiterMemory, RateLimiterRedis, RateLimiterRes } from 'rate-limiter-flexible';
import { env } from '../env';
import { clientIp } from '../lib/client-ip';
import { errorBody } from '../lib/errors';
import type { Tier } from './require-api-key';

const MINUTE_S = 60;
const DAY_S = 86_400;

// Budgets. Keyless (no key) uses the existing knobs so it stays configurable; a
// key lifts you to the free budget. demo is the website's own origin-locked key.
// No paid tier — this is an open project.
const PER_MINUTE: Record<Tier | 'keyless', number> = {
  keyless: env.RATE_LIMIT_PER_MINUTE,
  demo: 30,
  free: 120,
};
const PER_DAY: Record<Tier | 'keyless', number> = {
  keyless: env.RATE_LIMIT_PER_DAY,
  demo: 5_000,
  free: 20_000,
};

export const redis = env.REDIS_URL
  ? new Redis(env.REDIS_URL, { enableOfflineQueue: false, maxRetriesPerRequest: 1, lazyConnect: false })
  : null;

// ioredis reconnects on its own and the insurance limiter covers the gap.
redis?.on('error', () => {});

function makeLimiter(name: string, points: number, duration: number) {
  const prefix = `rl:${name}`;
  const memory = new RateLimiterMemory({ keyPrefix: prefix, points, duration });
  return redis ? new RateLimiterRedis({ storeClient: redis, keyPrefix: prefix, points, duration, insuranceLimiter: memory }) : memory;
}

type Tiers = Tier | 'keyless';

const perMinute: Record<Tiers, ReturnType<typeof makeLimiter>> = {
  keyless: makeLimiter('m:keyless', PER_MINUTE.keyless, MINUTE_S),
  demo: makeLimiter('m:demo', PER_MINUTE.demo, MINUTE_S),
  free: makeLimiter('m:free', PER_MINUTE.free, MINUTE_S),
};
const perDay: Record<Tiers, ReturnType<typeof makeLimiter>> = {
  keyless: makeLimiter('d:keyless', PER_DAY.keyless, DAY_S),
  demo: makeLimiter('d:demo', PER_DAY.demo, DAY_S),
  free: makeLimiter('d:free', PER_DAY.free, DAY_S),
};

const seconds = (ms: number) => String(Math.ceil(ms / 1000));

function minuteHeaders(points: number, result: RateLimiterRes) {
  return {
    'RateLimit-Limit': String(points),
    'RateLimit-Remaining': String(Math.max(0, result.remainingPoints)),
    'RateLimit-Reset': seconds(result.msBeforeNext),
  };
}

function tooMany(error: unknown): error is RateLimiterRes {
  return error instanceof RateLimiterRes;
}

export const rateLimit = () =>
  createMiddleware(async (c, next) => {
    const apiKey = c.get('apiKey');
    const tier: Tiers = apiKey?.tier ?? 'keyless';
    const identity = apiKey ? `key:${apiKey.id}` : `ip:${clientIp(c)}`;

    // The per-minute burst is the common limit, so set its headers on every response.
    let minute: RateLimiterRes;
    try {
      minute = await perMinute[tier].consume(identity);
    } catch (error) {
      if (!tooMany(error)) throw error;
      c.header('Retry-After', seconds(error.msBeforeNext));
      for (const [name, value] of Object.entries(minuteHeaders(PER_MINUTE[tier], error))) c.header(name, value);
      return errorBody(c, 429, 'rate_limited', `Too many requests: at most ${PER_MINUTE[tier]} a minute. Try again shortly.`);
    }

    // The daily total is the hard ceiling: past it, point to the downloadable dataset.
    try {
      await perDay[tier].consume(identity);
    } catch (error) {
      if (!tooMany(error)) throw error;
      c.header('Retry-After', seconds(error.msBeforeNext));
      return errorBody(
        c,
        429,
        'rate_limited',
        `Daily limit reached: at most ${PER_DAY[tier]} requests a day. Download the full dataset, or try again tomorrow.`,
      );
    }

    await next();

    for (const [name, value] of Object.entries(minuteHeaders(PER_MINUTE[tier], minute))) c.res.headers.set(name, value);
  });
