// Tapping an empty spot asks /v1/where which region, district and town it is in.
import type { LngLat } from 'maplibre-gl';
import { API_URL } from '../../config';
import { escapeHtml } from './format';
import type { Playground } from './types';

type Where = {
  region?: { name: string } | null;
  district?: { name: string } | null;
  locality?: { name: string } | null;
  neighbourhood?: { name: string } | null;
};

export const whereUrl = ({ lat, lng }: LngLat) => `/v1/where?lat=${lat.toFixed(5)}&lng=${lng.toFixed(5)}`;

const rowsHtml = (where: Where) =>
  [
    ['Region', where.region?.name],
    ['District', where.district?.name],
    ['Town', where.locality?.name],
    ['Neighbourhood', where.neighbourhood?.name],
  ]
    .map(([label, value]) => `<div><dt>${label}</dt><dd>${escapeHtml(value ?? '—')}</dd></div>`)
    .join('');

export async function showWhere({ map, pin, one }: Playground, point: LngLat) {
  const url = whereUrl(point);
  const body = one('[data-where-body]');

  pin.setLngLat(point).addTo(map);
  one<HTMLElement>('[data-hint]').hidden = true;
  one<HTMLElement>('[data-where]').hidden = false;
  one('[data-where-url]').textContent = `GET ${url}`;
  body.innerHTML = '<dd>Looking up…</dd>';

  try {
    body.innerHTML = rowsHtml(await (await fetch(`${API_URL}${url}`)).json());
  } catch {
    body.innerHTML = "<dd>Couldn't reach the API</dd>";
  }
}

export function closeWhere({ pin, one }: Playground) {
  one<HTMLElement>('[data-where]').hidden = true;
  pin.remove();
}
