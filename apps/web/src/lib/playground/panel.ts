// "Add a place" and "Report a problem" take over the sidebar and the request
// bar the same way, and give both back when they close.

import { syncSelectedResult } from './results';
import type { Playground, Request } from './types';

const PIN_SVG =
  '<svg viewBox="0 0 32 44" width="32" height="44" aria-hidden="true"><path d="M16 43S2 26.5 2 16a14 14 0 1 1 28 0c0 10.5-14 27-14 27z"/><circle cx="16" cy="16" r="5.5"/></svg>';

export type FormMode = 'add' | 'report';

export function createPin(gl: Playground['gl']) {
  const element = document.createElement('div');
  element.className = 'add-pin';
  element.innerHTML = PIN_SVG;

  return new gl.Marker({ element, draggable: true, anchor: 'bottom' });
}

export function setRequest({ one }: Playground, { verb, url }: Request) {
  one('.verb').textContent = verb;
  one('[data-url]').textContent = url;
}

function setHeading({ one }: Playground, title: string, subtitle: string) {
  one('[data-title]').textContent = title;
  one('[data-subtitle]').textContent = subtitle;
}

export function showError(error: HTMLElement, message: string) {
  error.textContent = message;
  error.hidden = false;
}

type FormOptions = { title: string; subtitle: string; url: string; curl: string };

export function enterForm(playground: Playground, mode: FormMode, options: FormOptions) {
  const { one, state } = playground;

  state.mode = mode;
  state.postCurl = options.curl;
  state.savedRequest = { verb: one('.verb').textContent ?? 'GET', url: one('[data-url]').textContent ?? '' };
  one<HTMLElement>('.panel').dataset.mode = mode;
  one<HTMLElement>('[data-where]').hidden = true;
  playground.popup.remove();
  syncSelectedResult(playground);
  playground.pin.remove();

  setHeading(playground, options.title, options.subtitle);
  setRequest(playground, { verb: 'POST', url: options.url });
  // Half open on phones, so the pin on the map stays in view.
  playground.sheet?.show('half');
}

export function leaveForm(playground: Playground) {
  const { one, state } = playground;

  state.mode = undefined;
  state.postCurl = undefined;
  delete one<HTMLElement>('.panel').dataset.mode;
  one<HTMLElement>('[data-hint]').hidden = true;

  setHeading(playground, 'Explore', 'Live from the PlacesGH API');
  if (state.savedRequest) setRequest(playground, state.savedRequest);
  playground.sheet?.show('half');
}
