// Mapbox when PUBLIC_MAPBOX_TOKEN is set, otherwise MapLibre with OpenFreeMap
// tiles. The two libraries share the API this site uses, so both are typed as MapLibre.
import mapboxCssUrl from 'mapbox-gl/dist/mapbox-gl.css?url';
import mapCssUrl from 'maplibre-gl/dist/maplibre-gl.css?url';
import mapWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

export type MapLibrary = typeof import('maplibre-gl');

export type Theme = 'light' | 'dark';

export const MAPBOX_TOKEN = import.meta.env.PUBLIC_MAPBOX_TOKEN;

export const OPENFREEMAP_STYLES = {
  dark: 'https://tiles.openfreemap.org/styles/dark',
  light: 'https://tiles.openfreemap.org/styles/positron',
};

export const MAPBOX_PRESETS = { light: 'day', dark: 'night' } as const;

export const theme = (): Theme => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

// The stylesheet is a separate file, added only when a map is about to load.
function addStylesheet() {
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = MAPBOX_TOKEN ? mapboxCssUrl : mapCssUrl;
  document.head.append(css);
}

async function loadMapbox() {
  const mapboxgl = (await import('mapbox-gl')).default;
  mapboxgl.accessToken = MAPBOX_TOKEN;

  return mapboxgl as unknown as MapLibrary;
}

// MapLibre parses tiles in a module worker; this points it at our bundled copy.
async function loadMapLibre() {
  const maplibre = await import('maplibre-gl');
  maplibre.setWorkerUrl(mapWorkerUrl);

  return maplibre;
}

export async function loadMapLibrary(): Promise<MapLibrary> {
  addStylesheet();

  return MAPBOX_TOKEN ? loadMapbox() : loadMapLibre();
}
