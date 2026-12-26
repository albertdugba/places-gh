import { runMigrations } from '@placesgh/db';
import { env } from '../env';

/**
 * Brings the production database up to date before the API serves traffic. A
 * failed migration stops the start, so the previous release keeps running.
 * Local development stays explicit, with `pnpm db:migrate`.
 */
export async function migrateOnStart(migrationsFolder: string) {
  if (env.NODE_ENV !== 'production') return;

  await runMigrations(env.DATABASE_URL, migrationsFolder);
  console.log('Database migrations up to date');
}
