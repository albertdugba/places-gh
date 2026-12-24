import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { createDb } from './client';

const migrationsFolder = new URL('../migrations', import.meta.url).pathname;

// No statement timeout: a migration (e.g. building an index on a large table)
// can run far longer than the app's per-query limit, and must not be cut off.
const { db, close } = createDb(process.env.DATABASE_URL!, { max: 1, statementTimeoutMs: 0 });

await migrate(db, { migrationsFolder });
console.log('migrations applied');

await close();
