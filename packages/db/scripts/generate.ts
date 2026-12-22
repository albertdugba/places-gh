// pnpm db:generate [--name=my_change]: drizzle-kit generate, then fix PostGIS types.
import { execFileSync } from 'node:child_process';

execFileSync('drizzle-kit', ['generate', ...process.argv.slice(2)], { stdio: 'inherit' });
execFileSync('tsx', ['scripts/fix-geography.ts'], { stdio: 'inherit' });
