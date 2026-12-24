// Reads categories/*.yaml, validates them and writes src/generated/categories.json.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import { type Category, categorySchema } from '../src/schema';

const root = join(import.meta.dirname, '..');
const sourceDir = join(root, 'categories');
const outputDir = join(root, 'src/generated');

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function readCategoryFile(file: string): Category[] {
  const result = z.array(categorySchema).safeParse(parse(readFileSync(join(sourceDir, file), 'utf8')));

  if (!result.success) fail(`Invalid category file ${file}:\n${z.prettifyError(result.error)}`);

  return result.data;
}

function assertUniqueIds(categories: Category[]) {
  const seen = new Set<string>();

  for (const category of categories) {
    if (seen.has(category.id)) fail(`Duplicate category id: ${category.id}`);
    seen.add(category.id);
  }
}

const files = readdirSync(sourceDir)
  .filter((file) => file.endsWith('.yaml'))
  .sort();

// Contact and accessibility attributes any place can carry; the OSM ingest adds
// them for every category, so each category documents them without repeating the
// list in every YAML file.
const COMMON_ATTRIBUTES = ['phone', 'email', 'website', 'opening_hours', 'wheelchair'];

const categories = files.flatMap(readCategoryFile);
assertUniqueIds(categories);

for (const category of categories) {
  category.attributes = [...new Set([...category.attributes, ...COMMON_ATTRIBUTES])];
}

mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, 'categories.json'), `${JSON.stringify(categories, null, 2)}\n`);
console.log(`categories: wrote ${categories.length} categories`);
