import { colorFor, iconFor, svgOf } from '../map-icons';
import { areaLine, detailLine, escapeHtml } from './format';
import { satelliteImage, wikiPhoto } from './photos';
import { osmEditLink } from './report';
import { syncSelectedResult } from './results';
import type { Place, Playground } from './types';
import { closeWhere } from './where';

export function closePlace(playground: Playground) {
  const { popup } = playground;
  if (!popup.isOpen()) return;
  syncSelectedResult(playground);
  popup.remove();
}

type Institution = {
  slug: string;
  name: string;
  type: string;
  logo: string;
  ussd?: string;
  swift?: string;
};

function institutionOf(place: Place): Institution | null {
  const inst = (place.attributes as Record<string, unknown> | undefined)?.institution;
  return inst && typeof inst === 'object' && 'logo' in inst ? (inst as Institution) : null;
}

const textHtml = (place: Place) =>
  `<div class="bubble-head"><span class="bubble-category" style="background:${colorFor(place.category, 'dark')}" aria-hidden="true">${svgOf(iconFor(place.category))}</span><div class="txt"><strong>${escapeHtml(place.display_name ?? place.name)}</strong><span>${escapeHtml(detailLine(place))}</span><em>${escapeHtml(place.address ?? areaLine(place.area))}</em></div></div>`;

const addressHtml = (place: Place) =>
  place.plus_code
    ? `<div class="bubble-codes">Plus Code <b>${escapeHtml(place.plus_code)}</b><span class="dot">·</span><a href="${escapeHtml(place.directions_url)}" target="_blank" rel="noopener">Directions</a></div>`
    : '';

const codesHtml = (place: Place) => {
  const inst = institutionOf(place);
  if (!inst || (!inst.ussd && !inst.swift)) return '';
  const bits: string[] = [];
  if (inst.ussd) bits.push(`USSD <b>${escapeHtml(inst.ussd)}</b>`);
  if (inst.swift) bits.push(`SWIFT <b>${escapeHtml(inst.swift)}</b>`);
  return `<div class="bubble-codes">${bits.join('<span class="dot">·</span>')}</div>`;
};

function imageHtml(place: Place) {
  const satellite = satelliteImage(place.location);
  return satellite
    ? `<figure class="bubble-image" data-bubble-image><img src="${escapeHtml(satellite)}" alt="Satellite view of ${escapeHtml(place.name)}" width="300" height="150"><figcaption>Satellite view</figcaption></figure>`
    : '<figure class="bubble-image" data-bubble-image hidden></figure>';
}

const ICON_FLAG =
  '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.33 2q2 0 3.67-1.2a1 1 0 0 1 1.6.8v11a1 1 0 0 1-.4.8 6 6 0 0 1-3.6 1.2c-3 0-5-2-7.33-2q-2 0-3.67 1.2"/></svg>';

// "Report a problem", and "Edit on OpenStreetMap" once we know it came from OSM.
const moreHtml = () =>
  `<div class="more"><button type="button" data-popup-report>${ICON_FLAG}Report a problem</button><a data-popup-osm target="_blank" rel="noopener" hidden>Edit on OpenStreetMap</a></div>`;

async function showOsmLink({ popup }: Playground, place: Place) {
  const url = await osmEditLink(place.id);
  const card = popup.getElement();
  const link = card?.querySelector<HTMLAnchorElement>('[data-popup-osm]');

  if (!url || !link || !popup.isOpen() || card?.dataset.placeId !== place.id) return;

  link.href = url;
  link.hidden = false;
}

type LabelledPhoto = { src: string; href: string; label: string };

function serverPhoto(place: Place): LabelledPhoto | null {
  if (!place.image) return null;
  const { url, source, attribution, license } = place.image;
  const credit = attribution ?? source;
  return { src: url, href: url, label: license ? `${credit} · ${license}` : credit };
}

async function photoFor(place: Place): Promise<LabelledPhoto | null> {
  const resolved = serverPhoto(place);
  if (resolved) return resolved;

  const wiki = await wikiPhoto(place);
  return wiki ? { src: wiki.src, href: wiki.page, label: 'Wikimedia Commons' } : null;
}

async function showPhoto({ popup }: Playground, place: Place, card: HTMLElement, figure: HTMLElement) {
  const photo = await photoFor(place);
  if (!photo || !popup.isOpen() || popup.getElement() !== card || card.dataset.placeId !== place.id) return;

  const image = new Image();
  image.alt = `Photo of ${place.name}`;
  image.onload = () => {
    if (!popup.isOpen() || popup.getElement() !== card || card.dataset.placeId !== place.id || !figure.isConnected) return;
    const caption = document.createElement('figcaption');
    const link = document.createElement('a');
    link.href = photo.href;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = `Photo · ${photo.label}`;
    caption.append(link);
    figure.replaceChildren(image, caption);
    figure.hidden = false;
  };
  image.src = photo.src;
}

export function showPlace(playground: Playground, place: Place) {
  const { lat, lng } = place.location;
  closeWhere(playground);
  playground.sheet?.show('peek');
  playground.popup
    .setLngLat([lng, lat])
    .setHTML(
      '<button type="button" class="bubble-close" data-bubble-close aria-label="Close place details">×</button>' +
        imageHtml(place) +
        textHtml(place) +
        addressHtml(place) +
        codesHtml(place) +
        moreHtml(),
    )
    .addTo(playground.map);
  const card = playground.popup.getElement();
  if (card) {
    card.dataset.placeId = place.id;
    syncSelectedResult(playground, place.id);
    const surface = card.querySelector<HTMLElement>('.mapboxgl-popup-content, .maplibregl-popup-content');
    surface?.style.setProperty('--bubble-accent', colorFor(place.category, 'dark'));
  }
  card?.querySelector('[data-bubble-close]')?.addEventListener('click', () => closePlace(playground));
  card?.querySelector('[data-popup-report]')?.addEventListener('click', () => playground.report?.(place));

  const figure = card?.querySelector<HTMLElement>('[data-bubble-image]');
  if (card && figure) {
    const img = figure.querySelector('img');
    img?.addEventListener('error', () => {
      if (img.isConnected) figure.hidden = true;
    });
    void showPhoto(playground, place, card, figure);
  }

  void showOsmLink(playground, place);
}
