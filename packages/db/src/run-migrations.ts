import { sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { createDb } from './client';

const MIGRATION_LOCK_ID = 727_001;

/**
 * Applies pending migrations, one process at a time. There is no statement
 * timeout: building an index on a large table can outlast the app's query limit.
 */
export async function runMigrations(databaseUrl: string, migrationsFolder: string) {
  const { db, close } = createDb(databaseUrl, { max: 1, statementTimeoutMs: 0 });

  try {
    await db.execute(sql`select pg_advisory_lock(${MIGRATION_LOCK_ID})`);
    await migrate(db, { migrationsFolder });
  } finally {
    await close();
  }
}
