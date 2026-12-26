// Counters live in Redis so every instance shares them. If Redis is down,
// rate-limiter-flexible falls back to the in-memory insurance limiter instead
// of failing requests.
import { createMiddleware } from 'hono/factory';
import { RateLimiterMemory, RateLimiterRedis, RateLimiterRes } from 'rate-limiter-flexible';
import { env } from '../env';
import { clientIp } from '../lib/client-ip';
import { errorBody } from '../lib/errors';
import { redis } from '../lib/redis';

const POINTS = env.RATE_LIMIT_PER_MINUTE;
const DURATION_S = 60;
const KEY_PREFIX = 'rl';

const memoryLimiter = new RateLimiterMemory({ keyPrefix: KEY_PREFIX, points: POINTS, duration: DURATION_S });

const limiter = redis
  ? new RateLimiterRedis({
      storeClient: redis,
      keyPrefix: KEY_PREFIX,
      points: POINTS,
      duration: DURATION_S,
      insuranceLimiter: memoryLimiter,
    })
  : memoryLimiter;

const seconds = (ms: number) => String(Math.ceil(ms / 1000));

function budgetHeaders(result: RateLimiterRes) {
  return {
    'RateLimit-Limit': String(POINTS),
    'RateLimit-Remaining': String(Math.max(0, result.remainingPoints)),
    'RateLimit-Reset': seconds(result.msBeforeNext),
  };
}

export const rateLimit = () =>
  createMiddleware(async (c, next) => {
    try {
      const result = await limiter.consume(clientIp(c));

      await next();

      for (const [name, value] of Object.entries(budgetHeaders(result))) c.res.headers.set(name, value);
    } catch (error) {
      if (!(error instanceof RateLimiterRes)) throw error;

      for (const [name, value] of Object.entries(budgetHeaders(error))) c.header(name, value);
      c.header('Retry-After', seconds(error.msBeforeNext));

      return errorBody(c, 429, 'rate_limited', `Too many requests: at most ${POINTS} a minute. Try again shortly.`);
    }
  });
