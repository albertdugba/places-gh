import type { Map as MlMap } from 'maplibre-gl';
import { MAPBOX_TOKEN, theme } from '../map';

const EMPTY = { type: 'FeatureCollection', features: [] } as const;

// Mapbox Standard: draw above the 3D buildings.
const topSlot = () => MAPBOX_TOKEN && { slot: 'top' };

function addGlowLayer(map: MlMap) {
  map.addLayer({
    id: 'places-glow',
    type: 'circle',
    source: 'places',
    ...topSlot(),
    paint: {
      'circle-radius': 13,
      'circle-color': ['get', 'color'],
      'circle-opacity': 0.22,
      'circle-blur': 0.6,
      // Mapbox lights layers like the buildings; this keeps the dots bright at night.
      ...(MAPBOX_TOKEN && { 'circle-emissive-strength': 1 }),
    },
  });
}

function addIconLayer(map: MlMap) {
  map.addLayer({
    id: 'places',
    type: 'symbol',
    source: 'places',
    ...topSlot(),
    layout: {
      'icon-image': ['get', 'icon'],
      'icon-size': ['interpolate', ['linear'], ['zoom'], 8, 0.55, 12, 0.8, 15, 1, 17, 1.15],
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      // Nearest first, so the closest place is drawn on top.
      'symbol-sort-key': ['-', 0, ['get', 'i']],
    },
    // A Mapbox-only property, so not in MapLibre's types.
    ...(MAPBOX_TOKEN && ({ paint: { 'icon-emissive-strength': 1 } } as object)),
  });
}

// Each library's own fonts; a font the tile server lacks draws no text at all.
const LABEL_FONT = MAPBOX_TOKEN ? ['DIN Pro Medium', 'Arial Unicode MS Regular'] : ['Noto Sans Bold'];

// The name beside each pin, in its colour. Names that would collide hide,
// nearest place first, while every pin stays. Colours come with the data, so a
// theme switch that keeps the layers (Mapbox) still recolours them.
function addLabelLayer(map: MlMap) {
  map.addLayer({
    id: 'places-labels',
    type: 'symbol',
    source: 'places',
    minzoom: 10,
    ...topSlot(),
    layout: {
      'text-field': ['get', 'name'],
      'text-font': LABEL_FONT,
      'text-size': ['interpolate', ['linear'], ['zoom'], 10, 11, 15, 13],
      'text-max-width': 9,
      'text-line-height': 1.1,
      'text-variable-anchor': ['left', 'right'],
      'text-radial-offset': ['interpolate', ['linear'], ['zoom'], 10, 0.9, 15, 1.3],
      'text-justify': 'auto',
      'symbol-sort-key': ['get', 'i'],
    },
    paint: {
      'text-color': ['get', 'labelColor'],
      'text-halo-color': ['get', 'labelHalo'],
      'text-halo-width': 1.5,
      'text-halo-blur': 0.4,
      ...(MAPBOX_TOKEN && { 'text-emissive-strength': 1 }),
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
  map.setTerrain({ source: 'terrain', exaggeration: 1.5 });
}

export function addLayers(map: MlMap) {
  if (MAPBOX_TOKEN) addTerrain(map);
  else addBuildings(map);

  map.addSource('places', { type: 'geojson', data: EMPTY });
  addGlowLayer(map);
  addLabelLayer(map);
  addIconLayer(map);
}
