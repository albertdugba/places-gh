import { defineConfig } from 'tsup';

// Bundles the API with the internal @placesgh/* packages into one file.
export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  target: 'node22',
  platform: 'node',
  clean: true,
  noExternal: [/^@placesgh\//],
});
