// proxy-addr, the library Express uses, walks X-Forwarded-For from the nearest
// hop and stops at the first untrusted address, so a client can't pick its own IP.
import type { IncomingMessage } from 'node:http';
import type { Context } from 'hono';
import proxyaddr from 'proxy-addr';
import { env } from '../env';

const trustedProxies = (env.TRUST_PROXY ?? '')
  .split(',')
  .map((entry) => entry.trim())
  .filter(Boolean);

const trust = proxyaddr.compile(trustedProxies);

// 'unknown' outside the Node server, such as in tests.
export function clientIp(c: Context): string {
  const incoming = (c.env as { incoming?: IncomingMessage } | undefined)?.incoming;

  if (!incoming?.socket) return 'unknown';

  return proxyaddr(incoming, trust);
}
