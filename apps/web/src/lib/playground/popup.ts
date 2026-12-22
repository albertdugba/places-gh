import { areaLine, detailLine, escapeHtml } from './format';
import { type Photo, satelliteImage, wikiPhoto } from './photos';
import type { Place, Playground } from './types';

const ICON_MAP =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>';

const ICON_ROUTE =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>';

function satelliteHtml(place: Place) {
  const satellite = satelliteImage(place.location);
  if (!satellite) return '';

  return `<figure class="ph"><img src="${escapeHtml(satellite)}" alt="Satellite view of ${escapeHtml(place.name)}" width="300" height="150"><figcaption>Satellite view</figcaption></figure>`;
}

const textHtml = (place: Place) =>
  `<div class="txt"><strong>${escapeHtml(place.display_name ?? place.name)}</strong><span>${escapeHtml(detailLine(place))}</span><em>${escapeHtml(areaLine(place.area))}</em></div>`;

function linksHtml({ lat, lng }: Place['location']) {
  const google = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

  return (
    `<div class="acts"><a href="${escapeHtml(google)}" target="_blank" rel="noopener">${ICON_MAP}Google Maps</a>` +
    `<a href="${escapeHtml(directions)}" target="_blank" rel="noopener">${ICON_ROUTE}Directions</a></div>`
  );
}

function photoCaption(photo: Photo) {
  return Object.assign(document.createElement('figcaption'), {
    innerHTML: `<a href="${escapeHtml(photo.page)}" target="_blank" rel="noopener">Photo · Wikimedia Commons</a>`,
  });
}

// Swaps the satellite view for a real photo, if the popup still shows this place.
async function showPhoto({ popup }: Playground, place: Place) {
  const photo = await wikiPhoto(place);
  const figure = popup.getElement()?.querySelector('.ph');

  if (!photo || !figure || !popup.isOpen() || popup.getLngLat().lat !== place.location.lat) return;

  const image = new Image();
  image.alt = `Photo of ${place.name}`;
  image.onload = () => figure.replaceChildren(image, photoCaption(photo));
  image.src = photo.src;
}

export function showPlace(playground: Playground, place: Place) {
  const { lat, lng } = place.location;

  playground.popup
    .setLngLat([lng, lat])
    .setHTML(satelliteHtml(place) + textHtml(place) + linksHtml(place.location))
    .addTo(playground.map);

  void showPhoto(playground, place);
}
