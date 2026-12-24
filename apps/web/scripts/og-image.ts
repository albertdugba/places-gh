// Renders public/og.png, the preview shown when the site is shared.
// Run after `data`: pnpm --filter @placesgh/web og
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { formatCount } from '../src/lib/format';

type Dot = number[];

type MapData = {
  width: number;
  height: number;
  country: string;
  regions: { d: string }[];
  places: Dot[];
  settlements: Dot[];
};

type Query = { city: string; path: string; at: [number, number]; total: number };

const WIDTH = 1200;
const HEIGHT = 630;
const MAP_HEIGHT = 510;
const BUSY_CELL = 25;

const root = join(import.meta.dirname, '..');

const readJson = (path: string) => JSON.parse(readFileSync(join(root, path), 'utf8'));

const dotsPath = (dots: Dot[]) => dots.map(([x, y]) => `M${x} ${y}h0`).join('');
const escapeXml = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function mapLayer(map: MapData) {
  const scale = MAP_HEIGHT / map.height;
  const quiet = map.places.filter((cell) => cell[2]! < BUSY_CELL);
  const busy = map.places.filter((cell) => cell[2]! >= BUSY_CELL);
  const regionBorders = map.regions
    .map((region) => `<path d="${region.d}" fill="none" stroke="#d8d8d8" stroke-width="0.8"/>`)
    .join('');

  return `<g transform="translate(${1112 - map.width * scale} 60) scale(${scale})">
    <path d="${map.country}" fill="none" stroke="#ababab" stroke-width="1.2" fill-rule="evenodd"/>
    ${regionBorders}
    <path d="${dotsPath(map.settlements)}" stroke="#888888" opacity="0.35" stroke-width="1.6" stroke-linecap="round"/>
    <path d="${dotsPath(quiet)}" stroke="#555555" opacity="0.55" stroke-width="3" stroke-linecap="round"/>
    <path d="${dotsPath(busy)}" stroke="#555555" opacity="0.8" stroke-width="5.6" stroke-linecap="round"/>
  </g>`;
}

function tooltipLayer(map: MapData, query: Query) {
  const scale = MAP_HEIGHT / map.height;
  const x = 1112 - map.width * scale + query.at[0] * scale;
  const y = 60 + query.at[1] * scale;
  const [path, params = ''] = query.path.split('?');

  return `<g>
    <path d="M${x} ${y} L${x + 9} 388" fill="none" stroke="#52816a" stroke-width="1.5"/>
    <circle cx="${x}" cy="${y}" r="9" fill="#087a4a" opacity="0.14"/>
    <circle cx="${x}" cy="${y}" r="4" fill="#087a4a"/>
    <rect x="850" y="290" width="290" height="98" rx="12" fill="#ffffff" stroke="#d8dfda"/>
    <rect x="866" y="305" width="42" height="23" rx="5" fill="#e5f2e9"/>
    <g font-family="Menlo, monospace">
      <text x="873" y="321" font-size="13" font-weight="700" fill="#08633e">GET</text>
      <text x="917" y="321" font-size="14" fill="#202020">${escapeXml(path!)}</text>
      <text x="866" y="347" font-size="13" fill="#505050">${escapeXml(params)}</text>
      <text x="866" y="372" font-size="13" fill="#505050">${escapeXml(query.city)} · ${formatCount(query.total)} results</text>
    </g>
  </g>`;
}

function textLayer(stats: { places: number; regions: number; districts: number }) {
  const logo = readFileSync(join(root, 'public/favicon.svg'), 'utf8').replace('<svg ', '<svg x="70" y="58" width="42" height="42" ');

  return `<g font-family="Helvetica Neue, Arial, sans-serif" fill="#141414">
    ${logo}
    <text x="126" y="90" font-size="32" font-weight="600" letter-spacing="-0.7">PlacesGH</text>
    <text x="70" y="218" font-size="64" font-weight="600" letter-spacing="-2.5">Ghana's places,</text>
    <text x="70" y="297" font-size="64" font-weight="600" letter-spacing="-2.5">in one open API.</text>
    <text x="70" y="369" font-size="25" fill="#505050">Location data for developers,</text>
    <text x="70" y="406" font-size="25" fill="#505050">open for everyone.</text>
    <path d="M70 478 H655" stroke="#d8d8d8"/>
    <text x="70" y="526" font-size="18" fill="#505050" font-family="Menlo, monospace">${formatCount(stats.places)} places  ·  ${stats.regions} regions  ·  ${stats.districts} districts</text>
    <text x="70" y="575" font-size="17" fill="#505050" font-family="Menlo, monospace">placesgh.dev</text>
  </g>`;
}

const map: MapData = readJson('src/data/map.json');
const queries: Query[] = readJson('src/data/queries.json');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <rect width="${WIDTH}" height="${HEIGHT}" fill="#fcfcfc"/>
  ${mapLayer(map)}
  ${tooltipLayer(map, queries[0]!)}
  ${textLayer(readJson('src/data/stats.json'))}
</svg>`;

await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(join(root, 'public/og.png'));

console.log('wrote public/og.png');
