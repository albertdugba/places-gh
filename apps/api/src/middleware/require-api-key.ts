// The read gate. A key arrives in Authorization (Bearer) or x-api-key; it's
// validated against Redis first (short TTL) and better-auth on a miss, then
// attached so the rate limiter can tier by it. During the grace window a
// missing or invalid key still passes with a warning header; once
// REQUIRE_API_KEY is on it's a 401. Never a Postgres round-trip per read.
import { createHash } from 'node:crypto';
import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import { env } from '../env';
import { auth } from '../lib/auth';
import { errorBody } from '../lib/errors';
import { redis } from './rate-limit';

export type Tier = 'demo' | 'free';
export type ApiKeyContext = { id: string; userId: string; tier: Tier };

declare module 'hono' {
  interface ContextVariableMap {
    apiKey?: ApiKeyContext;
  }
}

const CACHE_PREFIX = 'apikey:';
const CACHE_TTL_S = 60;
const INVALID = 'invalid';
const GET_A_KEY = 'Get one at https://placesgh.dev/keys.';

function presentedKey(c: Context): string | null {
  const header = c.req.header('authorization');
  if (header?.toLowerCase().startsWith('bearer ')) return header.slice(7).trim() || null;
  return c.req.header('x-api-key')?.trim() || null;
}

function digestOf(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

function tierOf(metadata: Record<string, unknown> | null): Tier {
  return metadata?.tier === 'demo' ? 'demo' : 'free';
}

async function readCache(digest: string): Promise<ApiKeyContext | typeof INVALID | null> {
  if (!redis) return null;
  try {
    const raw = await redis.get(CACHE_PREFIX + digest);
    if (!raw) return null;
    return raw === INVALID ? INVALID : (JSON.parse(raw) as ApiKeyContext);
  } catch {
    return null;
  }
}

async function writeCache(digest: string, value: ApiKeyContext | typeof INVALID): Promise<void> {
  if (!redis) return;
  try {
    await redis.set(CACHE_PREFIX + digest, value === INVALID ? INVALID : JSON.stringify(value), 'EX', CACHE_TTL_S);
  } catch {
    // A cache miss just costs one validation next time, never a failed read.
  }
}

async function validate(key: string): Promise<ApiKeyContext | null> {
  const digest = digestOf(key);
  const cached = await readCache(digest);
  if (cached === INVALID) return null;
  if (cached) return cached;

  const result = await auth.api.verifyApiKey({ body: { key } });
  if (!result.valid || !result.key) {
    await writeCache(digest, INVALID);
    return null;
  }

  const context: ApiKeyContext = { id: result.key.id, userId: result.key.referenceId, tier: tierOf(result.key.metadata) };
  await writeCache(digest, context);
  return context;
}

export const requireApiKey = () =>
  createMiddleware(async (c, next) => {
    const key = presentedKey(c);

    if (key) {
      const context = await validate(key);
      if (context) {
        c.set('apiKey', context);
        return next();
      }
      if (env.REQUIRE_API_KEY) return errorBody(c, 401, 'invalid_key', `That API key is not valid. ${GET_A_KEY}`);
      c.header('X-Api-Key-Warning', 'invalid API key; ignored during the grace period');
      return next();
    }

    if (env.REQUIRE_API_KEY) return errorBody(c, 401, 'missing_key', `This endpoint needs an API key. ${GET_A_KEY}`);
    c.header('X-Api-Key-Warning', `reads will soon require an API key. ${GET_A_KEY}`);
    return next();
  });
