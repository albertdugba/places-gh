import { createHash, timingSafeEqual } from 'node:crypto';
import type { Context, Next } from 'hono';
import { createMiddleware } from 'hono/factory';
import { DEMO_ORIGINS, env } from '../env';
import { auth } from '../lib/auth';
import { type ErrorCode, errorBody } from '../lib/errors';
import { redis } from './rate-limit';

export type Tier = 'demo' | 'free';
export type ApiKeyContext = { id: string; userId: string; tier: Tier };
type GateDenial = { code: ErrorCode; requiredMessage: string; warning: string };

declare module 'hono' {
  interface ContextVariableMap {
    apiKey?: ApiKeyContext;
  }
}

const CACHE_PREFIX = 'apikey:';
const CACHE_TTL_S = 60;
const INVALID = 'invalid';
const GET_A_KEY = 'Get one at https://placesgh.dev/keys.';
const DEMO_CONTEXT: ApiKeyContext = { id: 'demo', userId: 'demo', tier: 'demo' };

function presentedKey(c: Context): string | null {
  const header = c.req.header('authorization');
  if (header?.toLowerCase().startsWith('bearer ')) return header.slice(7).trim() || null;
  return c.req.header('x-api-key')?.trim() || null;
}

function isDemoKey(key: string): boolean {
  const demo = env.DEMO_API_KEY;
  if (!demo) return false;
  const presented = Buffer.from(key);
  const expected = Buffer.from(demo);
  return presented.length === expected.length && timingSafeEqual(presented, expected);
}

function requestOrigin(c: Context): string | null {
  const origin = c.req.header('origin');
  if (origin) return origin;
  const referer = c.req.header('referer');
  if (!referer) return null;
  try {
    return new URL(referer).origin;
  } catch {
    return null;
  }
}

function fromDemoOrigin(c: Context): boolean {
  const origin = requestOrigin(c);
  return origin !== null && DEMO_ORIGINS.includes(origin);
}

function gate(c: Context, next: Next, denial: GateDenial) {
  if (env.REQUIRE_API_KEY) return errorBody(c, 401, denial.code, denial.requiredMessage);
  c.header('X-Api-Key-Warning', denial.warning);
  return next();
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
  await redis.set(CACHE_PREFIX + digest, value === INVALID ? INVALID : JSON.stringify(value), 'EX', CACHE_TTL_S).catch(() => {});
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

    if (!key) {
      return gate(c, next, {
        code: 'missing_key',
        requiredMessage: `This endpoint needs an API key. ${GET_A_KEY}`,
        warning: `reads will soon require an API key. ${GET_A_KEY}`,
      });
    }

    if (isDemoKey(key)) {
      if (fromDemoOrigin(c)) {
        c.set('apiKey', DEMO_CONTEXT);
        return next();
      }
      return gate(c, next, {
        code: 'invalid_key',
        requiredMessage: `The demo key only works from the PlacesGH docs. ${GET_A_KEY}`,
        warning: 'demo key only works from the docs; ignored',
      });
    }

    const context = await validate(key);
    if (context) {
      c.set('apiKey', context);
      return next();
    }

    return gate(c, next, {
      code: 'invalid_key',
      requiredMessage: `That API key is not valid. ${GET_A_KEY}`,
      warning: 'invalid API key; ignored during the grace period',
    });
  });
