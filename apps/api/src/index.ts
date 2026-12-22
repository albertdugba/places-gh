import { serve } from '@hono/node-server';
import { createApp } from './app';
import { env } from './env';
import { closeDb } from './lib/db';
import { redis } from './middleware/rate-limit';

const server = serve({ fetch: createApp().fetch, port: env.PORT }, (info) => {
  console.log(`PlacesGH API on http://localhost:${info.port}  (docs: /docs)`);
});

async function shutDown() {
  await closeDb();
  await redis?.quit().catch(() => {});
  process.exit(0);
}

// Finish in-flight requests before exiting; containers send SIGTERM on deploy.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(shutDown);

    // Idle keep-alive connections would otherwise hold the server open.
    if ('closeIdleConnections' in server) server.closeIdleConnections();
  });
}
