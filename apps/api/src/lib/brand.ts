const INK = '#17120a';
const SUN = '#fbc21a';

const drawMark = (style: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <title>PlacesGH</title>
  <style>${style}</style>
  <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" stroke-width="2"/>
  <path d="M16 23.5 C12 18 11 15.5 11 13 A5 5 0 1 1 21 13 C21 15.5 20 18 16 23.5 Z M16 11.1 a1.9 1.9 0 1 0 0 3.8 a1.9 1.9 0 1 0 0 -3.8 Z" fill="currentColor" fill-rule="evenodd"/>
</svg>`;

const toDataUri = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;

export const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <title>PlacesGH</title>
  <circle cx="16" cy="16" r="15" fill="${SUN}" stroke="${INK}" stroke-width="2"/>
  <path transform="translate(-5.6 -5.6) scale(1.35)" d="M16 23.5 C12 18 11 15.5 11 13 A5 5 0 1 1 21 13 C21 15.5 20 18 16 23.5 Z M16 11.1 a1.9 1.9 0 1 0 0 3.8 a1.9 1.9 0 1 0 0 -3.8 Z" fill="${INK}" fill-rule="evenodd"/>
</svg>`;

export const LOGO_ON_LIGHT = toDataUri(drawMark(`svg { color: ${INK}; }`));
