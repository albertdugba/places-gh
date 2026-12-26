import { createMiddleware } from 'hono/factory';
import { Redis } from 'ioredis';
import { RateLimiterMemory, RateLimiterRedis, RateLimiterRes } from 'rate-limiter-flexible';
import { env } from '../env';
import { clientIp } from '../lib/client-ip';
import { errorBody } from '../lib/errors';
import type { Tier } from './require-api-key';

const MINUTE_S = 60;
const DAY_S = 86_400;
const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const WRITES_PER_MINUTE = env.RATE_LIMIT_WRITES_PER_MINUTE;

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
const perMinuteWrites = makeLimiter('w', WRITES_PER_MINUTE, MINUTE_S);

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

    if (WRITE_METHODS.has(c.req.method)) {
      try {
        await perMinuteWrites.consume(identity);
      } catch (error) {
        if (!tooMany(error)) throw error;
        c.header('Retry-After', seconds(error.msBeforeNext));
        for (const [name, value] of Object.entries(minuteHeaders(WRITES_PER_MINUTE, error))) c.header(name, value);
        return errorBody(
          c,
          429,
          'rate_limited',
          `Too many submissions: at most ${WRITES_PER_MINUTE} a minute. Every submission is reviewed by hand, so there is no need to resend.`,
        );
      }
    }

    let minute: RateLimiterRes;
    try {
      minute = await perMinute[tier].consume(identity);
    } catch (error) {
      if (!tooMany(error)) throw error;
      c.header('Retry-After', seconds(error.msBeforeNext));
      for (const [name, value] of Object.entries(minuteHeaders(PER_MINUTE[tier], error))) c.header(name, value);
      return errorBody(c, 429, 'rate_limited', `Too many requests: at most ${PER_MINUTE[tier]} a minute. Try again shortly.`);
    }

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
