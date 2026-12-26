import { Scalar } from '@scalar/hono-api-reference';
import type { Context } from 'hono';
import { env } from '../env';
import { LOGO_ON_DARK, LOGO_ON_LIGHT } from './brand';

const SIDEBAR_CSS = `
.t-doc__sidebar::before {
  content: 'PlacesGH';
  display: flex;
  align-items: center;
  flex: none;
  height: 3.25rem;
  padding: 0 1rem 0 2.75rem;
  font-weight: 600;
  font-size: 0.95rem;
  letter-spacing: -0.01em;
  color: var(--scalar-color-1);
  border-bottom: 1px solid var(--scalar-border-color);
  background: url("${LOGO_ON_LIGHT}") no-repeat left 1rem center;
  background-size: 1.35rem;
}
.dark-mode .t-doc__sidebar::before {
  background-image: url("${LOGO_ON_DARK}");
}
`;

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
  favicon: '/favicon.svg?v=2',
  hideModels: true,
  hideOpenInAiLinks: true,
  showDeveloperTools: 'never',
  defaultHttpClient: { targetKey: 'shell', clientKey: 'curl' },
  theme: 'default',
  customCss: SIDEBAR_CSS,
  authentication: env.DEMO_API_KEY
    ? { preferredSecurityScheme: 'ApiKey', securitySchemes: { ApiKey: { token: env.DEMO_API_KEY } } }
    : undefined,
});

export const docsPage = () => async (c: Context) => {
  const res = (await render(c, async () => undefined)) as Response;
  const html = (await res.text()).replace('</body>', `${OPEN_TOP_GROUPS}</body>`);
  return c.html(html);
};
