import { Scalar } from '@scalar/hono-api-reference';
import type { Context } from 'hono';
import { env } from '../env';
import { DOCS_CSS } from './docs-theme';

// Scalar can only open every tag (defaultOpenAllTags) or none — there's no option to open
// just the top-level groups. So open those once on load, client-side, which keeps every
// place type visible while the endpoints under each tag stay collapsed.
const OPEN_TOP_GROUPS = `<script>
(() => {
  let tries = 0;
  const timer = setInterval(() => {
    const links = document.querySelectorAll('a[href^="#tag-group/"]');
    let closed = 0;
    links.forEach((a) => {
      const toggle = a.parentElement && a.parentElement.querySelector(':scope > button');
      if (!toggle) return;
      const label = (toggle.getAttribute('aria-label') || toggle.textContent || '').trim();
      if (label.indexOf('Open Group') === 0) {
        toggle.click();
        closed++;
      }
    });
    if ((links.length && closed === 0) || ++tries > 50) clearInterval(timer);
  }, 100);
})();
</script>`;

const render = Scalar({
  url: '/openapi.json',
  pageTitle: 'PlacesGH API',
  favicon: '/favicon.svg?v=3',
  hideModels: true,
  hideOpenInAiLinks: true,
  showDeveloperTools: 'never',
  defaultHttpClient: { targetKey: 'shell', clientKey: 'curl' },
  theme: 'none',
  withDefaultFonts: false,
  customCss: DOCS_CSS,
  authentication: env.DEMO_API_KEY
    ? { preferredSecurityScheme: 'ApiKey', securitySchemes: { ApiKey: { token: env.DEMO_API_KEY } } }
    : undefined,
});

export const docsPage = () => async (c: Context) => {
  const res = (await render(c, async () => undefined)) as Response;
  const html = (await res.text()).replace('</body>', `${OPEN_TOP_GROUPS}</body>`);
  return c.html(html);
};
