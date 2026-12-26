// "Report a problem": what's wrong with a place, and the fix, sent for review.
// For "wrong spot" a pin starts on the place and is dragged to where it is.
import type { Marker } from 'maplibre-gl';
import { API_URL } from '../../config';
import { areaLine } from './format';
import { createPin, enterForm, leaveForm, showError } from './panel';
import type { Place, Playground } from './types';

type Issue = 'closed' | 'wrong_location' | 'wrong_name' | 'wrong_category' | 'duplicate' | 'other';

type Source = { source: string; source_id: string };

const CLOSE_IN_ZOOM = 17.5;

const NOTE_PLACEHOLDERS: Record<Issue, string> = {
  closed: 'How do you know? e.g. "The building is now a bank" (optional)',
  wrong_location: 'Anything that helps the reviewer (optional)',
  wrong_name: 'Anything that helps the reviewer (optional)',
  wrong_category: 'Anything that helps the reviewer (optional)',
  duplicate: 'Which place is it the same as? Name or address (optional)',
  other: "What's wrong?",
};

const exampleCurl = (placeId: string) =>
  `curl -X POST "${API_URL}/v1/places/${placeId}/reports" -H "content-type: application/json" -d '{"issue":"wrong_name","name":"…"}'`;

// "node/123" on OSM opens as openstreetmap.org/edit?node=123.
const OSM_ELEMENT = /^(node|way|relation)\/(\d+)$/;

export function osmEditUrl(sources: Source[]): string | undefined {
  for (const { source, source_id } of sources) {
    const match = source === 'osm' ? OSM_ELEMENT.exec(source_id) : null;

    if (match) return `https://www.openstreetmap.org/edit?${match[1]}=${match[2]}`;
  }
}

const editLinks = new Map<string, Promise<string | undefined>>();

// One request per place; the list endpoints don't carry sources.
export function osmEditLink(placeId: string): Promise<string | undefined> {
  if (!editLinks.has(placeId)) {
    const link = fetch(`${API_URL}/v1/places/${placeId}`)
      .then((response) => (response.ok ? response.json() : { sources: [] }))
      .then((place: { sources: Source[] }) => osmEditUrl(place.sources))
      .catch(() => undefined);

    editLinks.set(placeId, link);
  }

  return editLinks.get(placeId)!;
}

export function setUpReport(playground: Playground, restoreView: () => void) {
  const { map, one } = playground;
  const form = one<HTMLFormElement>('[data-report]');
  const done = one<HTMLElement>('[data-report-done]');
  const hint = one<HTMLElement>('[data-hint]');
  const error = one<HTMLElement>('[data-report-error]');
  const pin: Marker = createPin(playground.gl);
  let place: Place | undefined;
  let moved = false;

  const field = <T extends HTMLElement>(name: string) => form.elements.namedItem(name) as unknown as T;
  const value = (name: string) => field<HTMLInputElement>(name).value.trim();
  const issue = () => value('issue') as Issue | '';

  function showPinSpot() {
    const { lat, lng } = pin.getLngLat();
    one('[data-report-coords]').textContent = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
  }

  function pinMoved() {
    moved = true;
    error.hidden = true;
    one('[data-report-spot]').textContent = 'New spot';
    showPinSpot();
  }

  function placePin(current: Place) {
    const { lat, lng } = current.location;

    moved = false;
    one('[data-report-spot]').textContent = 'The pin is where we have it now. Move it to where it really is';

    pin.setLngLat([lng, lat]).addTo(map);
    showPinSpot();
    map.easeTo({ center: [lng, lat], zoom: Math.max(map.getZoom(), CLOSE_IN_ZOOM), pitch: 0, bearing: 0 });
    hint.textContent = 'Drag the pin, or tap the map, to where it really is';
    hint.hidden = false;
  }

  // Only the fields the chosen issue needs are shown.
  function showFieldsFor(chosen: Issue | '') {
    for (const element of form.querySelectorAll<HTMLElement>('[data-when]')) {
      element.hidden = element.dataset.when !== chosen;
    }

    field<HTMLTextAreaElement>('note').placeholder = chosen ? NOTE_PLACEHOLDERS[chosen] : 'Anything that helps';
    error.hidden = true;

    if (chosen === 'wrong_location' && place) placePin(place);
    else {
      pin.remove();
      hint.hidden = true;
    }
  }

  async function showOsmLink(current: Place) {
    const osm = one<HTMLElement>('[data-report-osm]');
    osm.hidden = true;

    const url = await osmEditLink(current.id);

    if (!url || place?.id !== current.id) return;

    one<HTMLAnchorElement>('[data-report-osm-link]').href = url;
    osm.hidden = false;
  }

  function open(current: Place) {
    place = current;
    enterForm(playground, 'report', {
      title: 'Report a problem',
      subtitle: 'Wrong, moved or gone? Tell us the fix.',
      url: `/v1/places/${current.id}/reports`,
      curl: exampleCurl(current.id),
    });

    form.reset();
    form.hidden = false;
    done.hidden = true;
    one('[data-report-name]').textContent = current.display_name ?? current.name;
    one('[data-report-area]').textContent = areaLine(current.area);
    field<HTMLInputElement>('name').value = current.name;
    field<HTMLSelectElement>('category').value = current.category;
    showFieldsFor('');
    void showOsmLink(current);
  }

  function close() {
    leaveForm(playground);
    form.hidden = true;
    done.hidden = true;
    pin.remove();
    place = undefined;
    restoreView();
  }

  // Each issue sends only its own fix.
  function reportBody(chosen: Issue) {
    const { lat, lng } = pin.getLngLat();
    const fixes: Partial<Record<Issue, object>> = {
      wrong_name: { name: value('name') },
      wrong_category: { category: field<HTMLSelectElement>('category').value },
      wrong_location: { location: { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) } },
    };

    return { issue: chosen, ...fixes[chosen], ...(value('note') && { note: value('note') }) };
  }

  // The same checks the API makes, said in words.
  function problemWith(chosen: Issue | ''): string | undefined {
    if (!chosen || !place) return "Choose what's wrong.";
    if (chosen === 'wrong_name' && (value('name').length < 2 || value('name') === place.name)) {
      return 'Type the name as it is on the sign.';
    }
    if (chosen === 'wrong_category' && field<HTMLSelectElement>('category').value === place.category) {
      return 'Pick the type it really is.';
    }
    if (chosen === 'wrong_location' && !moved) return 'Move the pin to where it really is.';
    if (chosen === 'other' && !value('note')) return "Say what's wrong.";
  }

  async function send(placeId: string, body: object) {
    const response = await fetch(`${API_URL}/v1/places/${placeId}/reports`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const result = await response.json();

    if (!response.ok) throw new Error(result.error?.message ?? response.statusText);

    return result as { id: string };
  }

  function showSent(id: string) {
    one('[data-report-done-url]').textContent = `GET /v1/reports/${id}`;
    form.hidden = true;
    done.hidden = false;
    pin.remove();
    hint.hidden = true;
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    error.hidden = true;

    const chosen = issue();
    const problem = problemWith(chosen);

    if (problem || !chosen || !place) {
      showError(error, problem ?? "Choose what's wrong.");
      return;
    }

    const button = one<HTMLButtonElement>('[data-report-send]');
    button.disabled = true;
    button.textContent = 'Sending…';

    try {
      showSent((await send(place.id, reportBody(chosen))).id);
    } catch (failure) {
      showError(error, `Couldn't send it: ${(failure as Error).message}`);
    } finally {
      button.disabled = false;
      button.textContent = 'Send report';
    }
  }

  form.addEventListener('change', (event) => {
    if ((event.target as HTMLInputElement).name === 'issue') showFieldsFor(issue());
  });
  form.addEventListener('submit', submit);
  pin.on('dragend', pinMoved);
  one('[data-report-cancel]').addEventListener('click', close);
  one('[data-report-close]').addEventListener('click', close);

  playground.report = open;

  return {
    // A tap on the map moves the pin, when there is one.
    movePinTo(point: Parameters<Marker['setLngLat']>[0]) {
      if (issue() !== 'wrong_location') return;

      pin.setLngLat(point);
      pinMoved();
    },
  };
}

export type Report = ReturnType<typeof setUpReport>;
