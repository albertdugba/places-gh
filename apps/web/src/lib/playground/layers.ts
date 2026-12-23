import type { Map as MlMap } from 'maplibre-gl';
import { MAPBOX_TOKEN, theme } from '../map';

const EMPTY = { type: 'FeatureCollection', features: [] } as const;

// Mapbox Standard: draw above the 3D buildings.
const topSlot = () => MAPBOX_TOKEN && { slot: 'top' };

// Keep each name attached to its own icon, and let the map make room for
// higher-priority places instead of drawing every badge on top of the others.
function addPlaceLayer(map: MlMap) {
  map.addLayer({
    id: 'places',
    type: 'symbol',
    source: 'places',
    ...topSlot(),
    layout: {
      'icon-image': ['get', 'icon'],
      'icon-size': ['interpolate', ['linear'], ['zoom'], 8, 0.65, 12, 0.85, 15, 1, 17, 1.1],
      'icon-padding': 3,
      'text-field': ['step', ['zoom'], '', 12, ['get', 'name']],
      'text-font': MAPBOX_TOKEN ? ['DIN Pro Bold', 'Arial Unicode MS Regular'] : ['Noto Sans Bold'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 12, 12, 15, 15, 18, 16],
      'text-max-width': 10,
      'text-line-height': 1.05,
      'text-variable-anchor': ['left', 'right'],
      'text-radial-offset': 1.25,
      'text-justify': 'auto',
      'text-padding': 3,
      'text-optional': true,
      'symbol-sort-key': ['get', 'i'],
    },
    paint: {
      'text-color': ['get', 'labelColor'],
      'text-halo-color': ['get', 'labelHalo'],
      'text-halo-width': 2,
      'text-halo-blur': 0.2,
      ...(MAPBOX_TOKEN && { 'text-emissive-strength': 1, 'icon-emissive-strength': 1 }),
    },
  });
}

// OpenFreeMap's buildings are flat: this raises them to their mapped height
// and adds a sky, so the tilted horizon isn't a blank band.
function addBuildings(map: MlMap) {
  const light = theme() === 'light';

  if (map.getLayer('building')) map.setLayoutProperty('building', 'visibility', 'none');

  map.addLayer({
    id: 'buildings-3d',
    type: 'fill-extrusion',
    source: 'openmaptiles',
    'source-layer': 'building',
    minzoom: 13,
    paint: {
      'fill-extrusion-color': light ? '#e4ddcf' : '#1d2333',
      'fill-extrusion-height': [
        'interpolate',
        ['linear'],
        ['zoom'],
        13,
        0,
        14.5,
        ['coalesce', ['get', 'render_height'], 6],
      ],
      'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
      'fill-extrusion-opacity': light ? 0.9 : 0.85,
    },
  });

  map.setSky({
    'sky-color': light ? '#f3ede1' : '#0b0f1a',
    'horizon-color': light ? '#faf6ee' : '#141a2a',
    'fog-color': light ? '#faf6ee' : '#0b0f1a',
    'sky-horizon-blend': 0.6,
    'horizon-fog-blend': 0.8,
    'fog-ground-blend': 0.4,
  });
}

// Mapbox's elevation tiles lift hills and valleys; a style switch drops them,
// so they come back with our layers.
function addTerrain(map: MlMap) {
  map.addSource('terrain', {
    type: 'raster-dem',
    url: 'mapbox://mapbox.mapbox-terrain-dem-v1',
    tileSize: 512,
    maxzoom: 14,
  });
  map.setTerrain({ source: 'terrain', exaggeration: 1 });
}

export function addLayers(map: MlMap) {
  if (MAPBOX_TOKEN) addTerrain(map);
  else addBuildings(map);

  map.addSource('places', { type: 'geojson', data: EMPTY });
  addPlaceLayer(map);
}
