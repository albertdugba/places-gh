import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(3000),
  PUBLIC_API_URL: z.url().optional(),
  DATABASE_URL: z.url(),
  SUGGESTION_SALT: z.string().min(16).optional(),
  DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),
  MAX_CONCURRENT_REQUESTS: z.coerce.number().int().positive().default(50),
  REDIS_URL: z.url().optional(),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(60),
  RATE_LIMIT_PER_DAY: z.coerce.number().int().positive().default(5000),
  RATE_LIMIT_WRITES_PER_MINUTE: z.coerce.number().int().positive().default(10),
  REQUIRE_API_KEY: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  DEMO_API_KEY: z.string().min(1).optional(),
  DEMO_ORIGINS: z.string().optional(),
  TRUST_PROXY: z.string().optional(),
  GITHUB_REPO: z
    .string()
    .regex(/^[\w.-]+\/[\w.-]+$/, 'owner/name')
    .default('albertdugba/placesgh'),
  GITHUB_TOKEN: z.string().min(1).optional(),
  GITHUB_WEBHOOK_SECRET: z.string().min(16).optional(),
  GITHUB_API_URL: z.url().default('https://api.github.com'),
  BETTER_AUTH_SECRET: z.string().min(1).optional(),
  BETTER_AUTH_URL: z.url().optional(),
  GITHUB_CLIENT_ID: z.string().min(1).optional(),
  GITHUB_CLIENT_SECRET: z.string().min(1).optional(),
  WEB_ORIGIN: z.url().optional(),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`);
  process.exit(1);
}

export const env = parsed.data;

export const PUBLIC_API_URL = env.PUBLIC_API_URL ?? `http://localhost:${env.PORT}`;

export const BETTER_AUTH_URL = env.BETTER_AUTH_URL ?? PUBLIC_API_URL;

function toOrigin(value: string): string | null {
  try {
    return new URL(value.trim()).origin;
  } catch {
    return null;
  }
}

function resolveDemoOrigins(): string[] {
  const sources = env.DEMO_ORIGINS ? env.DEMO_ORIGINS.split(',') : [PUBLIC_API_URL, env.WEB_ORIGIN, 'http://localhost:4321'];
  const origins = sources.map((value) => (value ? toOrigin(value) : null)).filter((value): value is string => value !== null);
  return [...new Set(origins)];
}

export const DEMO_ORIGINS = resolveDemoOrigins();
