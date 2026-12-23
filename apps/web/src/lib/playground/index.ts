// A live map on the real API: pick a kind of place, filter it, pan around, and
// click anywhere to see which region, district and town it's in.
import type { MapMouseEvent } from 'maplibre-gl';
import { API_URL } from '../../config';
import {
  loadMapLibrary,
  MAPBOX_STYLES,
  MAPBOX_TOKEN,
  type MapLibrary,
  OPENFREEMAP_STYLES,
  theme,
} from '../map';
import { type AddPlace, setUpAddPlace } from './add-place';
import { setNames } from './format';
import { addLayers } from './layers';
import { closePlace, showPlace } from './popup';
import { type Report, setUpReport } from './report';
import { isShownFor, loadResults, reloadResults, renderResults, searchText } from './results';
import { setUpSheet } from './sheet';
import type { Playground } from './types';
import { closeWhere, showWhere } from './where';

// A gentle tilt keeps buildings legible without stretching satellite imagery
// towards the horizon.
const VIEW = { pitch: 25, bearing: -12 };

const GHANA_BOUNDS: [[number, number], [number, number]] = [
  [-4.5, 3.8],
  [2.4, 12],
];

const COPIED_FOR_MS = 1500;

// With a Mapbox token the map uses Mapbox Standard, with 3D buildings and lighting;
// without one, MapLibre and OpenFreeMap, tilted, with extruded buildings.
function createMap(gl: MapLibrary, container: HTMLElement) {
  return new gl.Map({
    container,
    style: MAPBOX_TOKEN ? MAPBOX_STYLES.satellite.style : OPENFREEMAP_STYLES[theme()],
    ...(MAPBOX_TOKEN && { config: { basemap: MAPBOX_STYLES.satellite.basemap } }),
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

  return {
    gl,
    map,
    // focusAfterOpen would focus the popup's first link, and the browser would
    // scroll the page to it: clicks inside the iPad must not move the page.
    popup: new gl.Popup({
      closeButton: false,
      closeOnClick: false,
      focusAfterOpen: false,
      offset: 10,
      maxWidth: '300px',
      className: 'og-popup',
    }),
    pin: new gl.Marker({ color: '#f5c542', scale: 0.7 }),
    state: { kind: 'schools', basemap: 'satellite', places: [] },
    one,
    all,
  };
}

// 'style.load' fires on first load and again after the Map/Satellite switch
// swaps the basemap, which drops our layers, so they are added back each time.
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
}

type Forms = { addPlace: AddPlace; report: Report };

type MapboxMap = { setStyle: (style: string, options?: object) => void };

// Our layers and the terrain come back on 'style.load'.
function setUpBasemapSwitch(playground: Playground) {
  const button = playground.one<HTMLButtonElement>('[data-basemap]');

  if (!MAPBOX_TOKEN) return;

  button.hidden = false;
  button.addEventListener('click', () => {
    const next = playground.state.basemap === 'satellite' ? 'map' : 'satellite';
    const { style, basemap } = MAPBOX_STYLES[next];

    playground.state.basemap = next;
    button.setAttribute('aria-pressed', String(next === 'satellite'));
    (playground.map as unknown as MapboxMap).setStyle(style, { config: { basemap } });
  });
}

function onMapClick(playground: Playground, forms: Forms, event: MapMouseEvent) {
  const { mode } = playground.state;

  if (mode) {
    forms[mode === 'add' ? 'addPlace' : 'report'].movePinTo(event.lngLat);
    return;
  }

  const hit = playground.map.queryRenderedFeatures(event.point, { layers: ['places'] })[0];

  if (hit) showPlace(playground, playground.state.places[hit.properties!.i as number]!);
  else {
    closePlace(playground);
    showWhere(playground, event.lngLat);
  }
}

function setUpMapEvents(playground: Playground, forms: Forms) {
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

  map.on('click', (event: MapMouseEvent) => onMapClick(playground, forms, event));
}

function chooseKind(playground: Playground, kind: string) {
  playground.state.kind = kind;

  for (const field of playground.all<HTMLElement>('[data-for]')) field.hidden = !isShownFor(field, kind);

  closePlace(playground);
  reloadResults(playground, 0);
}

function jumpToCity({ map }: Playground, value: string) {
  const [lat, lng, zoom] = value.split(',').map(Number);

  map.flyTo({ center: [lng!, lat!], zoom: zoom! + 1.8, ...VIEW, speed: 1.6 });
}

function openListedPlace(playground: Playground, event: MouseEvent) {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-i]');
  if (!button) return;

  const place = playground.state.places[Number(button.dataset.i)]!;

  // On phones the sheet drops to its peek and the place sits low on the map,
  // so its card fits above it.
  playground.sheet?.show('peek');
  playground.map.easeTo({
    center: [place.location.lng, place.location.lat],
    zoom: Math.max(playground.map.getZoom(), 15),
    offset: playground.sheet?.placeOffset() ?? [0, 0],
  });
  showPlace(playground, place, event.detail !== 0);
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

    await navigator.clipboard.writeText(playground.state.postCurl ?? getCurl);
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
    openListedPlace(playground, event as MouseEvent),
  );

  setUpFilters(playground);
  setUpCopy(playground);
  setUpBasemapSwitch(playground);
}

export async function startPlayground(root: HTMLElement) {
  setNames(JSON.parse(root.dataset.names ?? '{}'));

  const playground = await createPlayground(root);
  playground.sheet = setUpSheet(playground);
  const restoreView = () => playground.map.easeTo({ ...VIEW, duration: 900 });
  const forms = {
    addPlace: setUpAddPlace(playground, restoreView),
    report: setUpReport(playground, restoreView),
  };

  keepLayers(playground);
  setUpMapEvents(playground, forms);
  setUpControls(playground);
}
