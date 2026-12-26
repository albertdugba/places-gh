import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { test } from 'vitest';
import { limitConcurrency } from './limit-concurrency';

test('requests past the limit get a 503, and every slot is freed, even after a failure', async () => {
  const release = Promise.withResolvers<void>();
  const app = new Hono()
    .use(limitConcurrency(1))
    .get('/slow', async (c) => {
      await release.promise;
      return c.text('done');
    })
    .get('/broken', () => {
      throw new Error('broken');
    })
    .get('/quick', (c) => c.text('ok'));
  app.onError((_, c) => c.text('failed', 500));

  const slow = app.request('/slow');
  const shed = await app.request('/quick');
  assert.equal(shed.status, 503);
  assert.equal(shed.headers.get('Retry-After'), '2');

  release.resolve();
  assert.equal((await slow).status, 200);
  assert.equal((await app.request('/broken')).status, 500);
  assert.equal((await app.request('/quick')).status, 200);
});
