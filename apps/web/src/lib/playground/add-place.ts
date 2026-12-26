// "Add a missing place": tap the map to place a pin, fill a short form, and see
// places that may already be there before the suggestion is sent.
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
const BUILDING_ZOOM = 16;
const LOCATE_TIMEOUT_MS = 10_000;

const TEXT = {
  start: 'Tap the building on the map',
  startDetail: 'Zoom or drag to find it first',
  closer: 'Closer now. Tap the building',
  placed: 'Drag the pin, or tap again, to adjust it',
  noLocation: "Couldn't get your location. Find it on the map instead.",
  fix: 'Tap the place, then "Report a problem"',
  abroad: "You're outside Ghana. Find it on the map instead.",
};

const EXAMPLE_POST_CURL = `curl -X POST "${API_URL}/v1/suggestions" -H "content-type: application/json" -d '{"name":"…","category":"health.pharmacy","location":{"lat":5.6,"lng":-0.2},"basis":"visited"}'`;

const osmEditorUrl = ({ lat, lng }: LngLat) =>
  `https://www.openstreetmap.org/edit?editor=id#map=19/${lat.toFixed(6)}/${lng.toFixed(6)}`;

export function setUpAddPlace(playground: Playground, restoreView: () => void) {
  const { map, state, one } = playground;
  const form = one<HTMLFormElement>('[data-add]');
  const done = one<HTMLElement>('[data-add-done]');
  const hint = one<HTMLElement>('[data-hint]');
  const duplicates = one<HTMLElement>('[data-dupes]');
  const addPin: Marker = createPin(playground.gl);
  const locateButton = one<HTMLButtonElement>('[data-add-locate]');
  const error = one<HTMLElement>('[data-add-error]');
  let placed = false;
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

    if (!placed || name.length < 2) {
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
      if ((error as Error).name !== 'AbortError') where.textContent = 'Pin placed';
    }

    scheduleDuplicateCheck();
  }

  function pinMoved() {
    const point = addPin.getLngLat();
    const line = one('[data-add-coords]');
    line.textContent = `${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}`;
    line.classList.remove('area');

    clearTimeout(pinTimer);
    pinTimer = setTimeout(() => describePinSpot(point), PIN_SETTLE_MS);
  }

  function showHint(text: string) {
    hint.textContent = text;
    hint.hidden = false;
  }

  function describeStep(title: string, detail: string) {
    one('[data-add-where]').textContent = title;
    const line = one('[data-add-coords]');
    line.textContent = detail;
    line.classList.add('area');
  }

  function clearPin() {
    whereController?.abort();
    clearTimeout(pinTimer);
    addPin.remove();
    placed = false;
    locateButton.hidden = !navigator.geolocation;
    describeStep(TEXT.start, TEXT.startDetail);
    showHint(TEXT.start);
  }

  function closeInOn(center: Parameters<Marker['setLngLat']>[0]) {
    map.easeTo({ center, zoom: Math.max(map.getZoom(), CLOSE_IN_ZOOM), pitch: 0, bearing: 0, duration: 900 });
  }

  function placePin(point: Parameters<Marker['setLngLat']>[0]) {
    addPin.setLngLat(point).addTo(map);
    placed = true;
    error.hidden = true;
    locateButton.hidden = true;
    describeStep('Looking up the area…', '');
    showHint(TEXT.placed);
    pinMoved();
  }

  function tapped(point: Parameters<Marker['setLngLat']>[0]) {
    if (placed || map.getZoom() >= BUILDING_ZOOM) {
      placePin(point);
      return;
    }

    closeInOn(point);
    describeStep(TEXT.closer, '');
    showHint(TEXT.closer);
  }

  function goToPosition({ coords }: GeolocationPosition) {
    locateButton.disabled = false;
    if (state.mode !== 'add' || placed) return;

    const position: [number, number] = [coords.longitude, coords.latitude];

    if (!map.getMaxBounds()?.contains(position)) {
      describeStep(TEXT.start, TEXT.abroad);
      return;
    }

    closeInOn(position);
    describeStep(TEXT.closer, '');
    showHint(TEXT.closer);
  }

  function locate() {
    locateButton.disabled = true;
    navigator.geolocation.getCurrentPosition(
      goToPosition,
      () => {
        locateButton.disabled = false;
        if (!placed) describeStep(TEXT.start, TEXT.noLocation);
      },
      { enableHighAccuracy: true, timeout: LOCATE_TIMEOUT_MS },
    );
  }

  function lookedUpSpot() {
    return one<HTMLElement>('[data-where]').hidden ? undefined : playground.pin.getLngLat();
  }

  function open() {
    const spot = lookedUpSpot();

    enterForm(playground, 'add', {
      title: 'Add a place',
      subtitle: 'Something missing? Put it on the map.',
      url: '/v1/suggestions',
      curl: EXAMPLE_POST_CURL,
    });
    form.hidden = false;
    done.hidden = true;
    error.hidden = true;
    categorySelect().value = CATEGORY_FOR_KIND[state.kind] ?? 'religion.church';

    clearPin();

    if (spot) {
      closeInOn(spot);
      placePin(spot);
    }
  }

  function close() {
    leaveForm(playground);
    form.hidden = true;
    done.hidden = true;
    clearPin();
    hint.hidden = true;
    restoreView();
  }

  function startAnother() {
    form.reset();
    duplicates.hidden = true;
    form.hidden = false;
    done.hidden = true;
    clearPin();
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
    one<HTMLAnchorElement>('[data-done-osm]').href = osmEditorUrl(addPin.getLngLat());
    form.hidden = true;
    done.hidden = false;
    addPin.remove();
    hint.hidden = true;
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    error.hidden = true;

    if (!placed) {
      showError(error, 'Tap the map to show where it is.');
      return;
    }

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

  locateButton.addEventListener('click', locate);
  one('[data-add-fix]').addEventListener('click', () => {
    close();
    showHint(TEXT.fix);
    one('[data-subtitle]').textContent = TEXT.fix;
  });
  one('[data-add-open]').addEventListener('click', () => (state.mode === 'add' ? close() : open()));
  one('[data-add-cancel]').addEventListener('click', close);
  one('[data-add-close]').addEventListener('click', close);
  one('[data-add-again]').addEventListener('click', startAnother);

  return { movePinTo: tapped };
}

export type AddPlace = ReturnType<typeof setUpAddPlace>;
