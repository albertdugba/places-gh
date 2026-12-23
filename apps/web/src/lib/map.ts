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

const MAPBOX_SHARED = {
  show3dObjects: true,
  showPointOfInterestLabels: false,
  showTransitLabels: false,
};

// Mapbox Standard in the site's palette: cream and gold by day, navy with gold
// main roads by night. Every key is listed in both, so switching themes resets
// what the other one changed.
export const MAPBOX_BASEMAPS = {
  light: {
    ...MAPBOX_SHARED,
    lightPreset: 'day',
    colorLand: 'hsl(42, 50%, 95%)',
    colorBuildings: 'hsl(40, 45%, 90%)',
    colorGreenspace: 'hsl(95, 35%, 82%)',
    colorWater: 'hsl(195, 45%, 78%)',
    colorRoads: 'hsl(40, 30%, 99%)',
    colorTrunks: 'hsl(42, 70%, 80%)',
    colorMotorways: 'hsl(41, 60%, 62%)',
    colorPlaceLabels: 'hsl(35, 15%, 25%)',
    colorRoadLabels: 'hsl(35, 12%, 40%)',
    colorAdminBoundaries: 'hsl(41, 60%, 45%)',
    roadsBrightness: 0.4,
  },
  dark: {
    ...MAPBOX_SHARED,
    lightPreset: 'night',
    colorLand: 'hsl(20, 20%, 95%)',
    colorBuildings: 'hsl(30, 53%, 93%)',
    colorGreenspace: 'hsl(115, 60%, 84%)',
    colorWater: 'hsl(200, 100%, 80%)',
    colorRoads: 'hsl(224, 25%, 80%)',
    colorTrunks: 'hsl(41, 60%, 45%)',
    colorMotorways: 'hsl(41, 80%, 55%)',
    colorPlaceLabels: 'hsl(0, 0%, 0%)',
    colorRoadLabels: 'hsl(0, 0%, 25%)',
    colorAdminBoundaries: 'hsl(345, 100%, 70%)',
    roadsBrightness: 0.7,
  },
} as const;

// The iPad's screen is always dark, whatever the site's theme. The light
// palette stays for the gold day look.
export const theme = (): Theme => 'dark';

// The iPad map: satellite in daylight over 3D terrain, or the night map with gold
// roads, one tap away.
export type Basemap = 'satellite' | 'map';

export const MAPBOX_STYLES: Record<Basemap, { style: string; basemap: object }> = {
  satellite: {
    style: 'mapbox://styles/mapbox/standard-satellite',
    basemap: { lightPreset: 'day', showPointOfInterestLabels: false, showTransitLabels: false },
  },
  map: { style: 'mapbox://styles/mapbox/standard', basemap: MAPBOX_BASEMAPS.dark },
};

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
