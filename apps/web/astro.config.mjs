// @ts-check
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

// The public URL of this site, used for canonical links and the sitemap.
const site = process.env.PUBLIC_SITE_URL ?? 'https://placesgh.dev';

export default defineConfig({
  site,
  integrations: [sitemap(), react()],
  // Static HTML, no client JavaScript unless a component asks for it.
  output: 'static',
  build: { inlineStylesheets: 'always' }, // one request for first paint
  compressHTML: true,
  vite: {
    // MapLibre's worker is an ES module.
    worker: { format: 'es' },
    // Pre-bundle these up front so Vite doesn't re-optimize mid-session (which
    // 504s the in-flight module request for a lazily-discovered dependency).
    optimizeDeps: {
      include: ['better-auth/client', '@better-auth/api-key/client', '@base-ui/react/dialog', '@base-ui/react/menu'],
    },
  },
});
