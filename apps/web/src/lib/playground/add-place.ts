// "Add a missing place": a draggable pin, a short form, and a check for places
// that may already be on the map before the suggestion is sent.
import type { LngLat, Marker } from 'maplibre-gl';
import { API_URL } from '../../config';
import { MAPBOX_PRESETS, MAPBOX_TOKEN, theme } from '../map';
import { areaLine, escapeHtml } from './format';
import type { Playground, Request } from './types';
import { whereUrl } from './where';

type Nearby = { name: string; distance_m: number; kind: string };

type MapboxMap = { setStyle: (style: string, options?: object) => void };

// The default type follows what the map is showing.
const CATEGORY_FOR_KIND: Record<string, string> = {
  schools: 'education.school.basic',
  churches: 'religion.church',
  mosques: 'religion.mosque',
  banks: 'finance.bank',
  atms: 'finance.atm',
  'forex-bureaus': 'finance.forex_bureau',
  hospitals: 'health.hospital',
  clinics: 'health.clinic',
  pharmacies: 'health.pharmacy',
  emergency: 'emergency.police',
  government: 'government.office',
  courts: 'justice.court',
  tourism: 'tourism.attraction',
  telecom: 'telecom.service_centre',
  markets: 'shopping.market',
};

const PIN_SVG =
  '<svg viewBox="0 0 32 44" width="32" height="44" aria-hidden="true"><path d="M16 43S2 26.5 2 16a14 14 0 1 1 28 0c0 10.5-14 27-14 27z"/><circle cx="16" cy="16" r="5.5"/></svg>';

const SATELLITE_STYLE = {
  on: 'mapbox://styles/mapbox/standard-satellite',
  off: 'mapbox://styles/mapbox/standard',
};

const PIN_SETTLE_MS = 250;
const DUPLICATE_CHECK_MS = 400;
const CLOSE_IN_ZOOM = 17.5;

export const EXAMPLE_POST_CURL = `curl -X POST "${API_URL}/v1/suggestions" -H "content-type: application/json" -d '{"name":"…","category":"health.pharmacy","location":{"lat":5.6,"lng":-0.2},"basis":"visited"}'`;

function createPin(gl: Playground['gl']) {
  const element = document.createElement('div');
  element.className = 'add-pin';
  element.innerHTML = PIN_SVG;

  return new gl.Marker({ element, draggable: true, anchor: 'bottom' });
}

export function setUpAddPlace(playground: Playground, restoreView: () => void) {
  const { map, popup, pin, state, one } = playground;
  const panel = one<HTMLElement>('.panel');
  const form = one<HTMLFormElement>('[data-add]');
  const done = one<HTMLElement>('[data-add-done]');
  const hint = one<HTMLElement>('[data-hint]');
  const duplicates = one<HTMLElement>('[data-dupes]');
  const addPin: Marker = createPin(playground.gl);
  let satellite = false;
  let whereController: AbortController | undefined;
  let duplicateController: AbortController | undefined;
  let pinTimer: ReturnType<typeof setTimeout>;
  let duplicateTimer: ReturnType<typeof setTimeout>;

  const field = <T extends HTMLElement>(name: string) => form.elements.namedItem(name) as unknown as T;
  const nameInput = () => field<HTMLInputElement>('name');
  const categorySelect = () => field<HTMLSelectElement>('category');
  const value = (name: string) => field<HTMLInputElement>(name).value.trim();

  function setRequest({ verb, url }: Request) {
    one('.verb').textContent = verb;
    one('[data-url]').textContent = url;
  }

  function setHeading(title: string, subtitle: string) {
    one('[data-title]').textContent = title;
    one('[data-subtitle]').textContent = subtitle;
  }

  // Our layers come back on 'style.load', as after a theme switch.
  function setSatellite(on: boolean) {
    if (!MAPBOX_TOKEN || on === satellite) return;

    satellite = on;
    one('[data-sat]').setAttribute('aria-pressed', String(on));
    (map as unknown as MapboxMap).setStyle(on ? SATELLITE_STYLE.on : SATELLITE_STYLE.off, {
      config: { basemap: { lightPreset: MAPBOX_PRESETS[theme()], showPointOfInterestLabels: false } },
    });
  }

  function showDuplicates(nearby: Nearby[]) {
    const items = nearby
      .map(
        (place) =>
          `<li><span>${escapeHtml(place.name)}</span><em>${place.distance_m} m${place.kind === 'suggestion' ? ' · waiting for review' : ''}</em></li>`,
      )
      .join('');

    duplicates.innerHTML = `<p>Already on the map? Check these first:</p><ul>${items}</ul>`;
    duplicates.hidden = false;
  }

  // "Is it already here?" The check is a courtesy: sending works without it.
  async function checkDuplicates() {
    const name = nameInput().value.trim();

    if (name.length < 2) {
      duplicates.hidden = true;
      return;
    }

    duplicateController?.abort();
    duplicateController = new AbortController();
    const { lat, lng } = addPin.getLngLat();
    const query = new URLSearchParams({
      name,
      category: categorySelect().value,
      lat: lat.toFixed(6),
      lng: lng.toFixed(6),
    });

    try {
      const response = await fetch(`${API_URL}/v1/suggestions/check?${query}`, {
        signal: duplicateController.signal,
      });
      const { data } = await response.json();

      if (data?.length) showDuplicates(data);
      else duplicates.hidden = true;
    } catch {}
  }

  function scheduleDuplicateCheck() {
    clearTimeout(duplicateTimer);
    duplicateTimer = setTimeout(checkDuplicates, DUPLICATE_CHECK_MS);
  }

  async function describePinSpot(point: LngLat) {
    whereController?.abort();
    whereController = new AbortController();
    const where = one('[data-add-where]');

    try {
      const response = await fetch(`${API_URL}${whereUrl(point)}`, { signal: whereController.signal });
      const area = await response.json();
      where.textContent = areaLine(area) || (area.region ? area.region.name : 'Outside Ghana');
    } catch (error) {
      if ((error as Error).name !== 'AbortError') where.textContent = 'Drag the pin onto the entrance';
    }

    scheduleDuplicateCheck();
  }

  function pinMoved() {
    const point = addPin.getLngLat();
    one('[data-add-coords]').textContent = `${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}`;

    clearTimeout(pinTimer);
    pinTimer = setTimeout(() => describePinSpot(point), PIN_SETTLE_MS);
  }

  function showHint() {
    hint.textContent = 'Drag the pin, or tap the map to move it';
    hint.hidden = false;
  }

  // Straight down and close in: easier to put the pin on the right building.
  function dropPinAtCenter() {
    const center = map.getCenter();

    addPin.setLngLat(center).addTo(map);
    map.easeTo({ center, zoom: Math.max(map.getZoom(), CLOSE_IN_ZOOM), pitch: 0, bearing: 0, duration: 900 });
  }

  function open() {
    state.adding = true;
    panel.dataset.mode = 'add';
    form.hidden = false;
    done.hidden = true;
    popup.remove();
    pin.remove();
    one<HTMLElement>('[data-where]').hidden = true;
    showHint();
    setHeading('Add a place', 'Something missing? Put it on the map.');
    one<HTMLElement>('[data-sat]').hidden = !MAPBOX_TOKEN;
    categorySelect().value = CATEGORY_FOR_KIND[state.kind] ?? 'religion.church';

    state.savedRequest = {
      verb: one('.verb').textContent ?? 'GET',
      url: one('[data-url]').textContent ?? '',
    };
    setRequest({ verb: 'POST', url: '/v1/suggestions' });

    dropPinAtCenter();
    pinMoved();
    nameInput().focus({ preventScroll: true });
  }

  function close() {
    state.adding = false;
    delete panel.dataset.mode;
    form.hidden = true;
    done.hidden = true;
    addPin.remove();
    setSatellite(false);
    hint.hidden = true;
    setHeading('Explore', 'Live from the PlacesGH API');

    if (state.savedRequest) setRequest(state.savedRequest);

    restoreView();
  }

  function startAnother() {
    form.reset();
    duplicates.hidden = true;
    form.hidden = false;
    done.hidden = true;
    addPin.setLngLat(map.getCenter()).addTo(map);
    hint.hidden = false;
    pinMoved();
    nameInput().focus();
  }

  function suggestionBody() {
    const { lat, lng } = addPin.getLngLat();

    return {
      name: value('name'),
      category: categorySelect().value,
      location: { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) },
      basis: (form.querySelector<HTMLInputElement>('input[name=basis]:checked')?.value ??
        'visited') as string,
      ...(value('digital_address') && { digital_address: value('digital_address') }),
      ...(value('note') && { note: value('note') }),
      ...(value('contributor_name') && { contributor_name: value('contributor_name') }),
    };
  }

  async function sendSuggestion(body: ReturnType<typeof suggestionBody>) {
    const response = await fetch(`${API_URL}/v1/suggestions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const result = await response.json();

    if (!response.ok) throw new Error(result.error?.message ?? response.statusText);

    return result as { id: string };
  }

  function showError(error: HTMLElement, message: string) {
    error.textContent = message;
    error.hidden = false;
  }

  function showSent(id: string) {
    one('[data-done-url]').textContent = `GET /v1/suggestions/${id}`;
    form.hidden = true;
    done.hidden = false;
    addPin.remove();
    hint.hidden = true;
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    const error = one<HTMLElement>('[data-add-error]');
    error.hidden = true;

    if (value('name').length < 2) {
      showError(error, 'Give the place its name, as on the sign.');
      nameInput().focus();
      return;
    }

    const body = suggestionBody();
    const send = one<HTMLButtonElement>('[data-add-send]');
    send.disabled = true;
    send.textContent = 'Sending…';

    try {
      showSent((await sendSuggestion(body)).id);
    } catch (failure) {
      showError(error, `Couldn't send it: ${(failure as Error).message}`);
    } finally {
      send.disabled = false;
      send.textContent = 'Send for review';
    }
  }

  addPin.on('dragend', pinMoved);
  nameInput().addEventListener('input', scheduleDuplicateCheck);
  categorySelect().addEventListener('change', scheduleDuplicateCheck);
  form.addEventListener('submit', submit);

  one('[data-add-open]').addEventListener('click', () => (state.adding ? close() : open()));
  one('[data-add-cancel]').addEventListener('click', close);
  one('[data-add-close]').addEventListener('click', close);
  one('[data-add-again]').addEventListener('click', startAnother);
  one('[data-sat]').addEventListener('click', () => setSatellite(!satellite));

  // A tap on the map while adding moves the pin there.
  return {
    movePinTo(point: Parameters<Marker['setLngLat']>[0]) {
      addPin.setLngLat(point);
      pinMoved();
    },
  };
}

export type AddPlace = ReturnType<typeof setUpAddPlace>;
