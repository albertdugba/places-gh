import { defineConfig } from 'tsup';

// Bundles the client to dist/ as both ESM (index.js) and CommonJS (index.cjs)
// with type declarations, so it works in Node, browsers and edge runtimes.
export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  sourcemap: true,
  treeshake: true,
  target: 'node18',
  outDir: 'dist',
});
