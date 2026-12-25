import { apiKey } from '@better-auth/api-key';
import { randomId } from '@placesgh/db';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { BETTER_AUTH_URL, env } from '../env';
import { db } from './db';

// Auth rows follow the same id shape as the rest of the DB (see @placesgh/db ids).
const AUTH_ID_PREFIX: Record<string, string> = {
  user: 'gh_usr',
  session: 'gh_ses',
  account: 'gh_act',
  verification: 'gh_ver',
  apikey: 'gh_key',
};

const githubEnabled = Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET);

// A shared parent domain lets one session cookie cover api. and the website.
// Only in production; localhost has no shared registrable domain.
const apiHost = new URL(BETTER_AUTH_URL).hostname;
const cookieDomain = apiHost.endsWith('placesgh.dev') ? '.placesgh.dev' : undefined;

export const auth = betterAuth({
  baseURL: BETTER_AUTH_URL,
  basePath: '/v1/auth',
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: 'pg' }),
  trustedOrigins: [env.WEB_ORIGIN ?? 'http://localhost:4321'],
  socialProviders: githubEnabled
    ? {
        github: {
          clientId: env.GITHUB_CLIENT_ID as string,
          clientSecret: env.GITHUB_CLIENT_SECRET as string,
        },
      }
    : undefined,
  // Metadata carries the rate tier; the gate does its own limiting, so the
  // plugin's per-key verify limiter stays off (see require-api-key + rate-limit).
  plugins: [apiKey({ enableMetadata: true, rateLimit: { enabled: false } })],
  advanced: {
    database: {
      generateId: ({ model }) => `${AUTH_ID_PREFIX[model.toLowerCase()] ?? 'gh'}_${randomId(12)}`,
    },
    ...(cookieDomain ? { crossSubDomainCookies: { enabled: true, domain: cookieDomain } } : {}),
  },
});
