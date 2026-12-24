import { Scalar } from '@scalar/hono-api-reference';
import { DOCS_CSS } from './docs-theme';

export const docsPage = () =>
  Scalar({
    url: '/openapi.json',
    pageTitle: 'PlacesGH API',
    hideModels: true,
    hideOpenInAiLinks: true,
    showDeveloperTools: 'never',
    defaultHttpClient: { targetKey: 'shell', clientKey: 'curl' },
    theme: 'none',
    darkMode: true,
    withDefaultFonts: false,
    customCss: DOCS_CSS,
  });
