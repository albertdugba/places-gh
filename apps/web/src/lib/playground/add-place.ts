// "Add a missing place": a draggable pin, a short form, and a check for places
// that may already be on the map before the suggestion is sent.
import type { LngLat, Marker } from 'maplibre-gl';
import { API_URL } from '../../config';
import { areaLine, escapeHtml } from './format';
import { createPin, enterForm, leaveForm, showError } from './panel';
import type { Playground } from './types';
import { whereUrl } from './where';

type Nearby = { name: string; distance_m: number; kind: string };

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
  accommodation: 'tourism.hotel',
  tourism: 'tourism.attraction',
  telecom: 'telecom.service_centre',
  markets: 'shopping.market',
};

const PIN_SETTLE_MS = 250;
const DUPLICATE_CHECK_MS = 400;
const CLOSE_IN_ZOOM = 17.5;

const EXAMPLE_POST_CURL = `curl -X POST "${API_URL}/v1/suggestions" -H "content-type: application/json" -d '{"name":"…","category":"health.pharmacy","location":{"lat":5.6,"lng":-0.2},"basis":"visited"}'`;

export function setUpAddPlace(playground: Playground, restoreView: () => void) {
  const { map, state, one } = playground;
  const form = one<HTMLFormElement>('[data-add]');
  const done = one<HTMLElement>('[data-add-done]');
  const hint = one<HTMLElement>('[data-hint]');
  const duplicates = one<HTMLElement>('[data-dupes]');
  const addPin: Marker = createPin(playground.gl);
  let whereController: AbortController | undefined;
  let duplicateController: AbortController | undefined;
  let pinTimer: ReturnType<typeof setTimeout>;
  let duplicateTimer: ReturnType<typeof setTimeout>;

  const field = <T extends HTMLElement>(name: string) => form.elements.namedItem(name) as unknown as T;
  const nameInput = () => field<HTMLInputElement>('name');
  const categorySelect = () => field<HTMLSelectElement>('category');
  const value = (name: string) => field<HTMLInputElement>(name).value.trim();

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
    enterForm(playground, 'add', {
      title: 'Add a place',
      subtitle: 'Something missing? Put it on the map.',
      url: '/v1/suggestions',
      curl: EXAMPLE_POST_CURL,
    });
    form.hidden = false;
    done.hidden = true;
    showHint();
    categorySelect().value = CATEGORY_FOR_KIND[state.kind] ?? 'religion.church';

    dropPinAtCenter();
    pinMoved();
    nameInput().focus({ preventScroll: true });
  }

  function close() {
    leaveForm(playground);
    form.hidden = true;
    done.hidden = true;
    addPin.remove();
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
    nameInput().focus({ preventScroll: true });
  }

  function suggestionBody() {
    const { lat, lng } = addPin.getLngLat();

    return {
      name: value('name'),
      category: categorySelect().value,
      location: { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) },
      basis: value('basis') || 'visited',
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
      nameInput().focus({ preventScroll: true });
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

  one('[data-add-open]').addEventListener('click', () => (state.mode === 'add' ? close() : open()));
  one('[data-add-cancel]').addEventListener('click', close);
  one('[data-add-close]').addEventListener('click', close);
  one('[data-add-again]').addEventListener('click', startAnother);

  // A tap on the map while adding moves the pin there.
  return {
    movePinTo(point: Parameters<Marker['setLngLat']>[0]) {
      addPin.setLngLat(point);
      pinMoved();
    },
  };
}

export type AddPlace = ReturnType<typeof setUpAddPlace>;
