import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { createDb } from './client';

const migrationsFolder = new URL('../migrations', import.meta.url).pathname;

const { db, close } = createDb(process.env.DATABASE_URL!, { max: 1 });

await migrate(db, { migrationsFolder });
console.log('migrations applied');

await close();
