import { createDb } from '@placesgh/db';
import { env } from '../env';

export const { db, close: closeDb } = createDb(env.DATABASE_URL, { max: env.DATABASE_POOL_MAX });
