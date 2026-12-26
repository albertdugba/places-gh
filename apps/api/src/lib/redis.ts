import { Redis } from 'ioredis';
import { env } from '../env';

const COMMAND_TIMEOUT_MS = 200;

export const redis = env.REDIS_URL
  ? new Redis(env.REDIS_URL, {
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
      lazyConnect: false,
      commandTimeout: COMMAND_TIMEOUT_MS,
    })
  : null;

let isDown = false;

function logDown(error: Error & { code?: string }) {
  if (isDown) return;
  isDown = true;
  console.error(JSON.stringify({ event: 'redis_down', reason: error.code ?? error.message }));
}

function logUp() {
  if (!isDown) return;
  isDown = false;
  console.log(JSON.stringify({ event: 'redis_up' }));
}

redis?.on('error', logDown);
redis?.on('ready', logUp);
