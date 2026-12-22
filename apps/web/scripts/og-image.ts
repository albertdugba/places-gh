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

const WIDTH = 1200;
const HEIGHT = 630;
const MAP_HEIGHT = 540;
const BUSY_CELL = 25;

const root = join(import.meta.dirname, '..');

const readJson = (path: string) => JSON.parse(readFileSync(join(root, path), 'utf8'));

const dotsPath = (dots: Dot[]) => dots.map(([x, y]) => `M${x} ${y}h0`).join('');

function mapLayer(map: MapData) {
  const scale = MAP_HEIGHT / map.height;
  const quiet = map.places.filter((cell) => cell[2]! < BUSY_CELL);
  const busy = map.places.filter((cell) => cell[2]! >= BUSY_CELL);
  const regionBorders = map.regions
    .map((region) => `<path d="${region.d}" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="0.9"/>`)
    .join('');

  return `<g transform="translate(${1140 - map.width * scale} 45) scale(${scale})">
    <path d="${map.country}" fill="rgba(245,197,66,0.04)" stroke="rgba(245,197,66,0.6)" stroke-width="1.6" fill-rule="evenodd"/>
    ${regionBorders}
    <path d="${dotsPath(map.settlements)}" stroke="rgba(141,151,170,0.35)" stroke-width="1.8" stroke-linecap="round"/>
    <path d="${dotsPath(quiet)}" stroke="#2fb67c" stroke-width="3.4" stroke-linecap="round"/>
    <path d="${dotsPath(busy)}" stroke="#f5c542" stroke-width="6" stroke-linecap="round"/>
  </g>`;
}

function textLayer(stats: { places: number; regions: number; districts: number }) {
  return `<g font-family="Inter, Helvetica Neue, Arial, sans-serif" fill="#e9edf4">
    <circle cx="86" cy="104" r="15" fill="none" stroke="#f5c542" stroke-width="4"/>
    <circle cx="86" cy="104" r="5.5" fill="#2fb67c"/>
    <text x="114" y="114" font-size="30" font-weight="600">PlacesGH</text>
    <text x="70" y="270" font-size="68" font-weight="700" letter-spacing="-2">Every place in Ghana.</text>
    <text x="70" y="352" font-size="68" font-weight="700" letter-spacing="-2" fill="#f5c542">One open API.</text>
    <text x="70" y="430" font-size="27" fill="#8d97aa">Schools, churches, mosques, banks and ATMs,</text>
    <text x="70" y="468" font-size="27" fill="#8d97aa">with region, district and town for each.</text>
    <text x="70" y="560" font-size="22" fill="#8d97aa" font-family="Menlo, monospace">${formatCount(stats.places)} places · ${stats.regions} regions · ${stats.districts} districts</text>
  </g>`;
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <rect width="${WIDTH}" height="${HEIGHT}" fill="#070b14"/>
  ${mapLayer(readJson('src/data/map.json'))}
  ${textLayer(readJson('src/data/stats.json'))}
</svg>`;

await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(join(root, 'public/og.png'));

console.log('wrote public/og.png');
