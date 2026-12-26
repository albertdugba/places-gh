import { fileURLToPath } from 'node:url';
import { runMigrations } from './run-migrations';

await runMigrations(process.env.DATABASE_URL!, fileURLToPath(new URL('../migrations', import.meta.url)));
console.log('migrations applied');
