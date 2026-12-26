// Every variable is described in .env.example.
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(3000),
  // Public base URL shown in the docs and OpenAPI servers list. Defaults to the
  // local port; set it to the deployed origin (e.g. https://api.placesgh.dev).
  PUBLIC_API_URL: z.url().optional(),
  DATABASE_URL: z.url(),
  SUGGESTION_SALT: z.string().min(16).optional(),
  DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),
  MAX_CONCURRENT_REQUESTS: z.coerce.number().int().positive().default(50),
  REDIS_URL: z.url().optional(),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(60),
  TRUST_PROXY: z.string().optional(),
  // Reports and suggestions become issues here; maintainers decide by comment.
  GITHUB_REPO: z
    .string()
    .regex(/^[\w.-]+\/[\w.-]+$/, 'owner/name')
    .default('albertdugba/placesgh'),
  GITHUB_TOKEN: z.string().min(1).optional(),
  GITHUB_WEBHOOK_SECRET: z.string().min(16).optional(),
  GITHUB_API_URL: z.url().default('https://api.github.com'),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`);
  process.exit(1);
}

export const env = parsed.data;

// Base URL for docs examples and the OpenAPI servers list.
export const PUBLIC_API_URL = env.PUBLIC_API_URL ?? `http://localhost:${env.PORT}`;
