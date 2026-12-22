// drizzle-kit quotes types it doesn't know, producing "geography(Point, 4326)",
// which Postgres rejects. This unquotes PostGIS geography types in migrations.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = join(import.meta.dirname, '../migrations');
for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql'))) {
  const path = join(dir, file);
  const sql = readFileSync(path, 'utf8');
  const fixed = sql.replace(/"(geography\([^)]*\))"/g, '$1');
  if (fixed !== sql) {
    writeFileSync(path, fixed);
    console.log(`fixed geography types in ${file}`);
  }
}
