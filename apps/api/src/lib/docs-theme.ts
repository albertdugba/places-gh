// Styles the Scalar API reference to match the website's black-and-white theme:
// near-black in dark mode, off-white in light mode, grey accents, Manrope and
// Geist Mono. The one touch of colour is a muted green for success, as on the
// site's live map.
export const DOCS_CSS = `
@import url('https://cdn.jsdelivr.net/npm/@fontsource-variable/manrope@5/index.css');
@import url('https://cdn.jsdelivr.net/npm/@fontsource-variable/geist-mono@5/index.css');

:root {
  --scalar-font: 'Manrope Variable', system-ui, sans-serif;
  --scalar-font-code: 'Geist Mono Variable', ui-monospace, Menlo, monospace;
  --scalar-radius: 4px;
  --scalar-radius-lg: 8px;
  --scalar-radius-xl: 10px;
}
.dark-mode {
  --scalar-background-1: #0a0a0a;
  --scalar-background-2: #141414;
  --scalar-background-3: #1e1e1e;
  --scalar-background-accent: rgb(255 255 255 / 0.08);
  --scalar-color-1: #f4f4f4;
  --scalar-color-2: #b0b0b0;
  --scalar-color-3: #808080;
  --scalar-color-accent: #e4e4e4;
  --scalar-border-color: rgb(255 255 255 / 0.12);
  --scalar-sidebar-background-1: #0a0a0a;
  --scalar-sidebar-color-1: #f4f4f4;
  --scalar-sidebar-color-2: #808080;
  --scalar-sidebar-border-color: rgb(255 255 255 / 0.12);
  --scalar-sidebar-item-hover-background: rgb(255 255 255 / 0.05);
  --scalar-sidebar-item-active-background: rgb(255 255 255 / 0.08);
  --scalar-sidebar-color-active: #f4f4f4;
  --scalar-sidebar-search-background: #141414;
  --scalar-sidebar-search-border-color: rgb(255 255 255 / 0.14);
  --scalar-button-1: #f4f4f4;
  --scalar-button-1-color: #0a0a0a;
  --scalar-button-1-hover: #e0e0e0;
  --scalar-color-green: #5fd39a;
  --scalar-color-blue: #cfcfcf;
  --pgh-method-get: #5fd39a;
  --pgh-method-post: #6ba5f7;
}
.light-mode {
  --scalar-background-1: #f6f6f6;
  --scalar-background-2: #efefef;
  --scalar-background-3: #e6e6e6;
  --scalar-background-accent: rgb(0 0 0 / 0.05);
  --scalar-color-1: #171717;
  --scalar-color-2: #4a4a4a;
  --scalar-color-3: #6e6e6e;
  --scalar-color-accent: #333333;
  --scalar-border-color: rgb(0 0 0 / 0.12);
  --scalar-sidebar-background-1: #f6f6f6;
  --scalar-sidebar-color-1: #171717;
  --scalar-sidebar-color-2: #6e6e6e;
  --scalar-sidebar-border-color: rgb(0 0 0 / 0.1);
  --scalar-sidebar-item-hover-background: rgb(0 0 0 / 0.04);
  --scalar-sidebar-item-active-background: rgb(0 0 0 / 0.06);
  --scalar-sidebar-color-active: #111111;
  --scalar-sidebar-search-background: #ffffff;
  --scalar-sidebar-search-border-color: rgb(0 0 0 / 0.18);
  --scalar-button-1: #171717;
  --scalar-button-1-color: #f6f6f6;
  --scalar-button-1-hover: #2a2a2a;
  --scalar-color-green: #138a57;
  --scalar-color-blue: #444444;
  --pgh-method-get: #138a57;
  --pgh-method-post: #1d6fe0;
}
/* Large headings, a touch bolder than the site's thin weight. */
.section-header h1, .section-header h2, h1.section-header-label, .introduction-section h1 {
  font-weight: 500 !important;
  letter-spacing: -0.03em;
}
/* Slightly bolder sidebar navigation labels. */
.scalar-sidebar-button {
  font-weight: 500 !important;
}
/* HTTP method badges keep conventional colours (GET green, POST blue) so the
   endpoint list is easy to scan — the one place colour is allowed here. */
.sidebar-heading-type[style*="--scalar-color-blue"],
.endpoint-method[style*="--scalar-color-blue"] {
  color: var(--pgh-method-get) !important;
}
.sidebar-heading-type[style*="--scalar-color-green"],
.endpoint-method[style*="--scalar-color-green"] {
  color: var(--pgh-method-post) !important;
}
`;
