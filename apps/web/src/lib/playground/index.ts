// A live map on the real API: pick a kind of place, filter it, pan around, and
// click anywhere to see which region, district and town it's in.
import type { MapMouseEvent, Map as MlMap } from 'maplibre-gl';
import { API_URL } from '../../config';
import {
  loadMapLibrary,
  MAPBOX_PRESETS,
  MAPBOX_TOKEN,
  type MapLibrary,
  OPENFREEMAP_STYLES,
  theme,
} from '../map';
import { type AddPlace, EXAMPLE_POST_CURL, setUpAddPlace } from './add-place';
import { setNames } from './format';
import { addLayers } from './layers';
import { showPlace } from './popup';
import { isShownFor, loadResults, reloadResults, renderResults, searchText } from './results';
import type { Playground } from './types';
import { closeWhere, showWhere } from './where';

type MapboxMap = { setConfigProperty: (importId: string, key: string, value: string) => void };

// Tilted and turned a little, so the city reads in 3D.
const VIEW = { pitch: 52, bearing: -18 };

const GHANA_BOUNDS: [[number, number], [number, number]] = [
  [-4.5, 3.8],
  [2.4, 12],
];

// Keeps the middle of the map clear of the floating sidebar on the iPad layout.
const SIDEBAR_PADDING = { left: 352, top: 24, right: 0, bottom: 64 };

const COPIED_FOR_MS = 1500;

const isPhone = () => matchMedia('(max-width: 760px)').matches;

// With a Mapbox token the map uses Mapbox Standard, with 3D buildings and lighting;
// without one, MapLibre and OpenFreeMap, tilted, with extruded buildings.
function createMap(gl: MapLibrary, container: HTMLElement) {
  return new gl.Map({
    container,
    style: MAPBOX_TOKEN ? 'mapbox://styles/mapbox/standard' : OPENFREEMAP_STYLES[theme()],
    ...(MAPBOX_TOKEN && {
      config: {
        basemap: {
          lightPreset: MAPBOX_PRESETS[theme()],
          show3dObjects: true,
          showPointOfInterestLabels: false,
          showTransitLabels: false,
        },
      },
    }),
    center: [-0.1905, 5.5705],
    zoom: 15.4,
    ...VIEW,
    minZoom: 6,
    maxBounds: GHANA_BOUNDS,
    attributionControl: { compact: true },
    cooperativeGestures: matchMedia('(pointer: coarse)').matches,
  });
}

async function createPlayground(root: HTMLElement): Promise<Playground> {
  const one = <T extends Element>(selector: string) => root.querySelector<T>(selector)!;
  const all = <T extends Element>(selector: string) => [...root.querySelectorAll<T>(selector)];

  const gl = await loadMapLibrary();
  const map = createMap(gl, one<HTMLElement>('[data-map]'));

  map.addControl(new gl.NavigationControl({ visualizePitch: true }), 'top-right');
  if (!isPhone()) map.setPadding(SIDEBAR_PADDING);

  return {
    gl,
    map,
    popup: new gl.Popup({ closeButton: false, offset: 10, maxWidth: '300px', className: 'og-popup' }),
    pin: new gl.Marker({ color: '#f5c542', scale: 0.7 }),
    state: { kind: 'schools', adding: false, places: [] },
    one,
    all,
  };
}

function switchBasemap(map: MlMap) {
  if (MAPBOX_TOKEN) {
    (map as unknown as MapboxMap).setConfigProperty('basemap', 'lightPreset', MAPBOX_PRESETS[theme()]);
  } else {
    map.setStyle(OPENFREEMAP_STYLES[theme()]);
  }
}

// 'style.load' fires on first load and again after a theme switch swaps the
// basemap, which drops our layers, so they are added back each time.
function keepLayers(playground: Playground) {
  let loaded = false;

  playground.map.on('style.load', () => {
    addLayers(playground.map);

    if (loaded) {
      renderResults(playground);
    } else {
      loaded = true;
      loadResults(playground);
    }
  });

  window.addEventListener('themechange', () => {
    switchBasemap(playground.map);
    renderResults(playground);
  });
}

function onMapClick(playground: Playground, addPlace: AddPlace, event: MapMouseEvent) {
  if (playground.state.adding) {
    addPlace.movePinTo(event.lngLat);
    return;
  }

  const hit = playground.map.queryRenderedFeatures(event.point, { layers: ['places'] })[0];

  if (hit) showPlace(playground, playground.state.places[hit.properties!.i as number]!);
  else showWhere(playground, event.lngLat);
}

function setUpMapEvents(playground: Playground, addPlace: AddPlace) {
  const { map } = playground;

  // While a name search is showing, moving the map doesn't change the results.
  map.on('moveend', () => {
    if (!searchText(playground)) reloadResults(playground);
  });

  map.on('mouseenter', 'places', () => {
    map.getCanvas().style.cursor = 'pointer';
  });
  map.on('mouseleave', 'places', () => {
    map.getCanvas().style.cursor = '';
  });

  map.on('click', (event: MapMouseEvent) => onMapClick(playground, addPlace, event));
}

function chooseKind(playground: Playground, kind: string) {
  playground.state.kind = kind;

  for (const field of playground.all<HTMLElement>('[data-for]')) field.hidden = !isShownFor(field, kind);

  playground.popup.remove();
  reloadResults(playground, 0);
}

function jumpToCity({ map }: Playground, value: string) {
  const [lat, lng, zoom] = value.split(',').map(Number);

  map.flyTo({ center: [lng!, lat!], zoom: zoom! + 1.8, ...VIEW, speed: 1.6 });
}

function openListedPlace(playground: Playground, target: HTMLElement) {
  const button = target.closest<HTMLButtonElement>('[data-i]');
  if (!button) return;

  const place = playground.state.places[Number(button.dataset.i)]!;

  playground.map.easeTo({
    center: [place.location.lng, place.location.lat],
    zoom: Math.max(playground.map.getZoom(), 15),
  });
  showPlace(playground, place);
}

// Selects reload at once; typing waits for a pause.
function setUpFilters(playground: Playground) {
  for (const element of playground.all<HTMLInputElement | HTMLSelectElement>('[data-param]')) {
    const isSelect = element.tagName === 'SELECT';

    element.addEventListener(isSelect ? 'change' : 'input', () =>
      reloadResults(playground, isSelect ? 0 : 350),
    );
  }
}

function setUpCopy(playground: Playground) {
  const button = playground.one('[data-copy]');

  button.addEventListener('click', async () => {
    const getCurl = `curl "${API_URL}${playground.one('[data-url]').textContent}"`;

    await navigator.clipboard.writeText(playground.state.adding ? EXAMPLE_POST_CURL : getCurl);
    button.textContent = 'Copied';
    setTimeout(() => {
      button.textContent = 'Copy';
    }, COPIED_FOR_MS);
  });
}

function setUpControls(playground: Playground) {
  const { one } = playground;

  one('[data-where-close]').addEventListener('click', () => closeWhere(playground));

  one<HTMLSelectElement>('[data-kind]').addEventListener('change', (event) =>
    chooseKind(playground, (event.target as HTMLSelectElement).value),
  );

  one<HTMLSelectElement>('[data-jump]').addEventListener('change', (event) =>
    jumpToCity(playground, (event.target as HTMLSelectElement).value),
  );

  one('[data-results]').addEventListener('click', (event) =>
    openListedPlace(playground, event.target as HTMLElement),
  );

  setUpFilters(playground);
  setUpCopy(playground);
}

export async function startPlayground(root: HTMLElement) {
  setNames(JSON.parse(root.dataset.names ?? '{}'));

  const playground = await createPlayground(root);
  const addPlace = setUpAddPlace(playground, () => playground.map.easeTo({ ...VIEW, duration: 900 }));

  keepLayers(playground);
  setUpMapEvents(playground, addPlace);
  setUpControls(playground);
}
