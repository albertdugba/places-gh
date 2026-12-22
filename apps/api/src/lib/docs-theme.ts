// Styles the Scalar API reference to match the website: warm near-black with
// gold tints in dark mode, cream in light mode, Geist and Geist Mono.
export const DOCS_CSS = `
@import url('https://cdn.jsdelivr.net/npm/@fontsource-variable/geist@5/index.css');
@import url('https://cdn.jsdelivr.net/npm/@fontsource-variable/geist-mono@5/index.css');

:root {
  --scalar-font: 'Geist Variable', system-ui, sans-serif;
  --scalar-font-code: 'Geist Mono Variable', ui-monospace, Menlo, monospace;
  --scalar-radius: 4px;
  --scalar-radius-lg: 8px;
  --scalar-radius-xl: 10px;
}
.dark-mode {
  --scalar-background-1: #0a0907;
  --scalar-background-2: #12100c;
  --scalar-background-3: #19160f;
  --scalar-background-accent: rgb(242 193 78 / 0.12);
  --scalar-color-1: #fbf5e6;
  --scalar-color-2: #c9bea6;
  --scalar-color-3: #9d917a;
  --scalar-color-accent: #f2c14e;
  --scalar-border-color: rgb(242 193 78 / 0.14);
  --scalar-sidebar-background-1: #0a0907;
  --scalar-sidebar-color-1: #fbf5e6;
  --scalar-sidebar-color-2: #9d917a;
  --scalar-sidebar-border-color: rgb(242 193 78 / 0.14);
  --scalar-sidebar-item-hover-background: rgb(242 193 78 / 0.06);
  --scalar-sidebar-item-active-background: rgb(242 193 78 / 0.12);
  --scalar-sidebar-color-active: #f2c14e;
  --scalar-sidebar-search-background: #12100c;
  --scalar-sidebar-search-border-color: rgb(242 193 78 / 0.2);
  --scalar-button-1: #f6ecd6;
  --scalar-button-1-color: #0a0907;
  --scalar-button-1-hover: #e9dfc8;
  --scalar-color-green: #5fd39a;
  --scalar-color-blue: #f2c14e;
}
.light-mode {
  --scalar-background-1: #faf6ec;
  --scalar-background-2: #f2ecdd;
  --scalar-background-3: #e9e1cd;
  --scalar-background-accent: rgb(143 101 0 / 0.1);
  --scalar-color-1: #0b0a08;
  --scalar-color-2: #4a4234;
  --scalar-color-3: #74695a;
  --scalar-color-accent: #8f6500;
  --scalar-border-color: rgb(42 37 27 / 0.12);
  --scalar-sidebar-background-1: #faf6ec;
  --scalar-sidebar-color-1: #0b0a08;
  --scalar-sidebar-color-2: #74695a;
  --scalar-sidebar-border-color: rgb(42 37 27 / 0.12);
  --scalar-sidebar-item-hover-background: rgb(42 37 27 / 0.05);
  --scalar-sidebar-item-active-background: rgb(143 101 0 / 0.1);
  --scalar-sidebar-color-active: #8f6500;
  --scalar-sidebar-search-background: #ffffff;
  --scalar-sidebar-search-border-color: rgb(42 37 27 / 0.2);
  --scalar-button-1: #16130d;
  --scalar-button-1-color: #faf6ec;
  --scalar-button-1-hover: #2a251b;
  --scalar-color-green: #138a57;
  --scalar-color-blue: #8f6500;
}
/* Thin, large headings like the website. */
.section-header h1, .section-header h2, h1.section-header-label, .introduction-section h1 {
  font-weight: 300 !important;
  letter-spacing: -0.03em;
}
`;
