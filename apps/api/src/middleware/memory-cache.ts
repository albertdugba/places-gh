// Lists that only change on import (categories, regions, districts, stats) are
// kept in memory for 10 minutes, keyed by the full URL.
import { createMiddleware } from 'hono/factory';
import { LRUCache } from 'lru-cache';

type SavedResponse = { status: number; headers: [string, string][]; body: ArrayBuffer };

const MAX_ENTRIES = 500;
const MAX_BYTES = 32 * 1024 * 1024;
const TTL_MS = 10 * 60 * 1000;

const saved = new LRUCache<string, SavedResponse>({
  max: MAX_ENTRIES,
  maxSize: MAX_BYTES,
  sizeCalculation: ({ body }) => body.byteLength + 1,
  ttl: TTL_MS,
});

const replay = (response: SavedResponse) => new Response(response.body, { status: response.status, headers: response.headers });

async function save(key: string, response: Response) {
  const body = await response.clone().arrayBuffer();

  saved.set(key, { status: 200, headers: [...response.headers.entries()], body });
}

export const memoryCache = () =>
  createMiddleware(async (c, next) => {
    if (c.req.method !== 'GET') return next();

    const key = c.req.url;
    const hit = saved.get(key);

    if (hit) {
      c.res = replay(hit);
      c.res.headers.set('X-Cache', 'HIT');
      return;
    }

    await next();

    if (c.res.status === 200) await save(key, c.res);
    c.res.headers.set('X-Cache', 'MISS');
  });

export const clearMemoryCache = () => saved.clear();
