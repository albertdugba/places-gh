import { API_URL } from '../../config';
import { colorFor, iconFor, svgOf } from '../map-icons';
import { areaLine, detailLine, escapeHtml, formatDistance } from './format';
import { drawMarkers } from './markers';
import type { Page, Place, Playground } from './types';

const PAGE_SIZE = '100';
const LISTED = 60;
const MIN_RADIUS_M = 5000;
const MAX_RADIUS_M = 50_000;

let controller: AbortController | undefined;

// A typed name searches all of Ghana, not just what's on screen: people search
// for a place because they don't know where it is.
export const searchText = ({ one }: Playground) => one<HTMLInputElement>('[data-param="q"]').value.trim();

export const isShownFor = (element: Element, kind: string) => {
  const field = element.closest<HTMLElement>('[data-for]');

  return !field || field.dataset.for!.split(' ').includes(kind);
};

// From the centre to a corner, so the query covers what's on screen. Zoomed in
// close it still looks a few km out, so a small town isn't empty.
function screenRadius({ map }: Playground) {
  const corner = map.getBounds().getNorthEast();

  return Math.max(MIN_RADIUS_M, Math.min(MAX_RADIUS_M, Math.round(map.getCenter().distanceTo(corner))));
}

function buildParams(playground: Playground) {
  const params = new URLSearchParams();

  for (const element of playground.all<HTMLInputElement | HTMLSelectElement>('[data-param]')) {
    if (isShownFor(element, playground.state.kind) && element.value.trim()) {
      params.set(element.dataset.param!, element.value.trim());
    }
  }

  if (!searchText(playground)) {
    const center = playground.map.getCenter();
    params.set('near', `${center.lat.toFixed(4)},${center.lng.toFixed(4)}`);
    params.set('radius', String(screenRadius(playground)));
  }

  params.set('limit', PAGE_SIZE);

  return params;
}

// The part of the name that matches the search is bold, as in a search field's suggestions.
function nameHtml(name: string, query: string) {
  const start = query ? name.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (start < 0) return `<b>${escapeHtml(name)}</b>`;

  const end = start + query.length;

  return `${escapeHtml(name.slice(0, start))}<b>${escapeHtml(name.slice(start, end))}</b>${escapeHtml(name.slice(end))}`;
}

// Match the badges and accents to the map's dark palette.
const iconHtml = (category: string) =>
  `<span class="icon" aria-hidden="true">${svgOf(iconFor(category))}</span>`;

const listItemHtml = (
  place: Place,
  index: number,
  query: string,
) => `<li><button type="button" data-i="${index}" data-place-id="${escapeHtml(place.id)}" style="--result-accent:${colorFor(place.category, 'dark')}">
            ${iconHtml(place.category)}
            <span class="name">${nameHtml(place.display_name ?? place.name, query)}</span>
            <span class="dist">${formatDistance(place.distance_m)}</span>
            <span class="detail">${escapeHtml([detailLine(place), areaLine(place.area)].filter(Boolean).join(' · '))}</span>
          </button></li>`;

export function syncSelectedResult(playground: Playground, placeId?: string) {
  for (const button of playground.all<HTMLButtonElement>('[data-results] [data-place-id]')) {
    if (button.dataset.placeId === placeId) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  }
}

export function renderResults(playground: Playground) {
  const { places } = playground.state;
  const query = searchText(playground);

  drawMarkers(playground.map, places);
  playground.one<HTMLOListElement>('[data-results]').innerHTML = places
    .slice(0, LISTED)
    .map((place, index) => listItemHtml(place, index, query))
    .join('');
  syncSelectedResult(playground, playground.popup.isOpen() ? playground.popup.getElement()?.dataset.placeId : undefined);
}

function countText(count: number, hasMore: boolean, searching: boolean) {
  if (count === 0) return searching ? 'No match anywhere in Ghana' : 'Nothing here. Try zooming out.';

  return `${count}${hasMore ? '+' : ''} ${searching ? 'across Ghana' : 'on screen, nearest first'}`;
}

// While a form is open the bar shows its POST, so the GET is kept for after.
function showRequest(playground: Playground, path: string) {
  const url = path.replaceAll('%2C', ',');

  if (playground.state.mode) playground.state.savedRequest = { verb: 'GET', url };
  else playground.one('[data-url]').textContent = url;
}

async function fetchPage(path: string, signal: AbortSignal): Promise<Page> {
  const response = await fetch(`${API_URL}${path}`, { signal });
  const body = await response.json();

  if (!response.ok) throw new Error(body.error?.message ?? response.statusText);

  return body;
}

function fitToResults({ gl, map }: Playground, places: Place[]) {
  const bounds = new gl.LngLatBounds();

  for (const place of places) bounds.extend([place.location.lng, place.location.lat]);

  map.fitBounds(bounds, { padding: 80, maxZoom: 15.5, duration: 1200 });
}

function showFailure(playground: Playground, error: Error) {
  playground.state.places = [];
  renderResults(playground);
  playground.one('[data-count]').textContent = `Couldn't reach the API (${error.message})`;
  playground.one('[data-time]').textContent = '';
}

export async function loadResults(playground: Playground) {
  controller?.abort();
  controller = new AbortController();

  const path = `/v1/${playground.state.kind}?${buildParams(playground)}`;
  showRequest(playground, path);
  playground.one('[data-count]').textContent = 'Loading…';
  const startedAt = performance.now();

  try {
    const page = await fetchPage(path, controller.signal);
    const places = page.data;
    const searching = !!searchText(playground);

    playground.state.places = places;
    playground.one('[data-count]').textContent = countText(places.length, !!page.next_cursor, searching);
    playground.one('[data-time]').textContent = `${Math.round(performance.now() - startedAt)} ms`;
    renderResults(playground);

    if (searching && places.length) fitToResults(playground, places);
  } catch (error) {
    if ((error as Error).name !== 'AbortError') showFailure(playground, error as Error);
  }
}

let timer: ReturnType<typeof setTimeout>;

export function reloadResults(playground: Playground, delay = 250) {
  clearTimeout(timer);
  timer = setTimeout(() => loadResults(playground), delay);
}
