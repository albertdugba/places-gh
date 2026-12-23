// Map markers: a Lucide line icon (ISC licence) on a badge coloured by
// kind of place, drawn to a canvas once per icon and colour.
import ambulance from 'lucide-static/icons/ambulance.svg?raw';
import arrowDown from 'lucide-static/icons/arrow-down.svg?raw';
import arrowLeftRight from 'lucide-static/icons/arrow-left-right.svg?raw';
import arrowUp from 'lucide-static/icons/arrow-up.svg?raw';
import baby from 'lucide-static/icons/baby.svg?raw';
import banknote from 'lucide-static/icons/banknote.svg?raw';
import bedDouble from 'lucide-static/icons/bed-double.svg?raw';
import bookmark from 'lucide-static/icons/bookmark.svg?raw';
import building2 from 'lucide-static/icons/building-2.svg?raw';
import camera from 'lucide-static/icons/camera.svg?raw';
import castle from 'lucide-static/icons/castle.svg?raw';
import check from 'lucide-static/icons/check.svg?raw';
import chevronDown from 'lucide-static/icons/chevron-down.svg?raw';
import chevronLeft from 'lucide-static/icons/chevron-left.svg?raw';
import chevronRight from 'lucide-static/icons/chevron-right.svg?raw';
import church from 'lucide-static/icons/church.svg?raw';
import circleMinus from 'lucide-static/icons/circle-minus.svg?raw';
import creditCard from 'lucide-static/icons/credit-card.svg?raw';
import cross from 'lucide-static/icons/cross.svg?raw';
import ellipsis from 'lucide-static/icons/ellipsis.svg?raw';
import eye from 'lucide-static/icons/eye.svg?raw';
import fileText from 'lucide-static/icons/file-text.svg?raw';
import flame from 'lucide-static/icons/flame.svg?raw';
import flaskConical from 'lucide-static/icons/flask-conical.svg?raw';
import fuel from 'lucide-static/icons/fuel.svg?raw';
import graduationCap from 'lucide-static/icons/graduation-cap.svg?raw';
import gripVertical from 'lucide-static/icons/grip-vertical.svg?raw';
import home from 'lucide-static/icons/home.svg?raw';
import hospital from 'lucide-static/icons/hospital.svg?raw';
import landmark from 'lucide-static/icons/landmark.svg?raw';
import locateFixed from 'lucide-static/icons/locate-fixed.svg?raw';
import lock from 'lucide-static/icons/lock.svg?raw';
import mail from 'lucide-static/icons/mail.svg?raw';
import mapPin from 'lucide-static/icons/map-pin.svg?raw';
import minus from 'lucide-static/icons/minus.svg?raw';
import mosque from 'lucide-static/icons/mosque.svg?raw';
import navigation from 'lucide-static/icons/navigation.svg?raw';
import phone from 'lucide-static/icons/phone.svg?raw';
import pill from 'lucide-static/icons/pill.svg?raw';
import plus from 'lucide-static/icons/plus.svg?raw';
import scale from 'lucide-static/icons/scale.svg?raw';
import school from 'lucide-static/icons/school.svg?raw';
import search from 'lucide-static/icons/search.svg?raw';
import share from 'lucide-static/icons/share.svg?raw';
import shield from 'lucide-static/icons/shield.svg?raw';
import shoppingBag from 'lucide-static/icons/shopping-bag.svg?raw';
import shoppingCart from 'lucide-static/icons/shopping-cart.svg?raw';
import smartphone from 'lucide-static/icons/smartphone.svg?raw';
import stethoscope from 'lucide-static/icons/stethoscope.svg?raw';
import store from 'lucide-static/icons/store.svg?raw';
import treePalm from 'lucide-static/icons/tree-palm.svg?raw';
import trees from 'lucide-static/icons/trees.svg?raw';
import user from 'lucide-static/icons/user.svg?raw';
import utensils from 'lucide-static/icons/utensils.svg?raw';
import wallet from 'lucide-static/icons/wallet.svg?raw';
import x from 'lucide-static/icons/x.svg?raw';

const SVGS: Record<string, string> = {
  school,
  'graduation-cap': graduationCap,
  baby,
  church,
  mosque,
  landmark,
  banknote,
  'arrow-left-right': arrowLeftRight,
  hospital,
  stethoscope,
  pill,
  'flask-conical': flaskConical,
  eye,
  shield,
  flame,
  ambulance,
  'building-2': building2,
  mail,
  lock,
  scale,
  'bed-double': bedDouble,
  castle,
  trees,
  camera,
  'tree-palm': treePalm,
  smartphone,
  store,
  'shopping-bag': shoppingBag,
  'shopping-cart': shoppingCart,
  fuel,
  'map-pin': mapPin,
  cross,
  phone,
  navigation,
  'file-text': fileText,
  'credit-card': creditCard,
  user,
  search,
  check,
  'locate-fixed': locateFixed,
  wallet,
  home,
  plus,
  x,
  'grip-vertical': gripVertical,
  'arrow-up': arrowUp,
  'arrow-down': arrowDown,
  'chevron-left': chevronLeft,
  'chevron-right': chevronRight,
  'chevron-down': chevronDown,
  bookmark,
  share,
  minus,
  'circle-minus': circleMinus,
  utensils,
  ellipsis,
};

type Theme = 'light' | 'dark';

const DEFAULT_ICON = 'map-pin';

// Dark symbols stay crisp against the lighter, category-coloured badges.
const GLYPH_COLOR = '#22252b';

// Category id (or its prefix) → icon. Most specific first.
const ICON_BY_CATEGORY: [string, string][] = [
  ['education.childcare', 'baby'],
  ['education.school', 'school'],
  ['education.', 'graduation-cap'],
  ['religion.church', 'church'],
  ['religion.mosque', 'mosque'],
  ['finance.bank', 'landmark'],
  ['finance.atm', 'banknote'],
  ['finance.forex_bureau', 'arrow-left-right'],
  ['health.hospital', 'hospital'],
  ['health.polyclinic', 'hospital'],
  ['health.maternity', 'baby'],
  ['health.pharmacy', 'pill'],
  ['health.chemical_seller', 'pill'],
  ['health.laboratory', 'flask-conical'],
  ['health.eye_clinic', 'eye'],
  ['health.', 'stethoscope'],
  ['emergency.police', 'shield'],
  ['emergency.fire_station', 'flame'],
  ['emergency.ambulance', 'ambulance'],
  ['government.post_office', 'mail'],
  ['government.prison', 'lock'],
  ['government.', 'building-2'],
  ['justice.', 'scale'],
  ['tourism.hotel', 'bed-double'],
  ['tourism.guest_house', 'bed-double'],
  ['tourism.resort', 'tree-palm'],
  ['tourism.beach', 'tree-palm'],
  ['tourism.heritage', 'castle'],
  ['tourism.museum', 'landmark'],
  ['tourism.park', 'trees'],
  ['tourism.', 'camera'],
  ['telecom.', 'smartphone'],
  ['shopping.mall', 'shopping-bag'],
  ['shopping.supermarket', 'shopping-cart'],
  ['shopping.', 'store'],
  ['transport.fuel_station', 'fuel'],
];

// One hue per family. [light, dark], adjusted for map and list contrast.
const HUES: Record<string, [string, string]> = {
  brown: ['#a2845e', '#e8aa82'],
  gray: ['#8e8e93', '#c8cbd1'],
  green: ['#34c759', '#74db92'],
  forest: ['#2e9e4f', '#69d28c'],
  red: ['#ff3b30', '#ff828d'],
  pink: ['#ff2d55', '#f78bc7'],
  orange: ['#ff9500', '#ffb65d'],
  indigo: ['#5856d6', '#a9a7fa'],
  blue: ['#007aff', '#81b9ff'],
  purple: ['#af52de', '#d8a2f5'],
  teal: ['#30b0c7', '#80dbe8'],
};

// Category id (or its prefix) → hue. Most specific first.
const HUE_BY_CATEGORY: [string, string][] = [
  ['education.', 'brown'],
  ['religion.', 'indigo'],
  ['finance.', 'blue'],
  ['health.', 'red'],
  ['emergency.police', 'indigo'],
  ['emergency.fire_station', 'orange'],
  ['emergency.', 'red'],
  ['government.', 'blue'],
  ['justice.', 'indigo'],
  ['tourism.hotel', 'purple'],
  ['tourism.guest_house', 'purple'],
  ['tourism.park', 'forest'],
  ['tourism.beach', 'forest'],
  ['tourism.resort', 'forest'],
  ['tourism.', 'pink'],
  ['telecom.', 'teal'],
  ['shopping.', 'orange'],
  ['transport.', 'blue'],
];

export const BADGE = 30;

export const BADGE_RATIO = 2;

const GLYPH_SIZE = 15;

const findByPrefix = (table: [string, string][], category: string) =>
  table.find(([prefix]) => category === prefix || category.startsWith(prefix))?.[1];

// Coloured with currentColor, for inline use.
export const svgOf = (icon: string) => (SVGS[icon] ?? SVGS[DEFAULT_ICON]!).replace(/<!--.*?-->/s, '');

export const iconFor = (category: string) => findByPrefix(ICON_BY_CATEGORY, category) ?? DEFAULT_ICON;

export const colorFor = (category: string, theme: Theme) => {
  const hue = findByPrefix(HUE_BY_CATEGORY, category);

  return HUES[hue ?? 'gray']![theme === 'light' ? 0 : 1];
};

// Text in the badge's colour reads poorly on the map, so labels take a deeper
// shade by day and a lighter one by night.
const LABEL_MIX = { light: ['#000000', 0.28], dark: ['#ffffff', 0.12] } as const;

function mixHex(hex: string, withHex: string, amount: number) {
  const channels = (value: string) =>
    [1, 3, 5].map((start) => Number.parseInt(value.slice(start, start + 2), 16));
  const [from, to] = [channels(hex), channels(withHex)];
  const mixed = from.map((channel, index) => Math.round(channel + (to[index]! - channel) * amount));

  return `#${mixed.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

export function labelColorFor(category: string, theme: Theme) {
  const [withHex, amount] = LABEL_MIX[theme];

  return mixHex(colorFor(category, theme), withHex, amount);
}

function drawCircle(ctx: CanvasRenderingContext2D, size: number, fill: string, ring: string) {
  // A soft shadow lifts the badge off the map.
  ctx.shadowColor = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur = 4 * BADGE_RATIO;
  ctx.shadowOffsetY = 1 * BADGE_RATIO;

  const radius = size / 2 - 3 * BADGE_RATIO;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // Lit from above, as on Apple Maps: lighter at the top, a touch deeper below.
  const sheen = ctx.createLinearGradient(0, size / 2 - radius, 0, size / 2 + radius);
  sheen.addColorStop(0, 'rgba(255,255,255,0.34)');
  sheen.addColorStop(0.6, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.08)');
  ctx.fillStyle = sheen;
  ctx.fill();

  ctx.lineWidth = 2 * BADGE_RATIO;
  ctx.strokeStyle = ring;
  ctx.stroke();
}

async function loadGlyph(icon: string) {
  const svg = svgOf(icon)
    .replaceAll('currentColor', GLYPH_COLOR)
    .replace('stroke-width="2"', 'stroke-width="2.4"');
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();

  return image;
}

// Returns ImageData for map.addImage.
export async function badge(icon: string, fill: string, ring: string): Promise<ImageData> {
  const size = BADGE * BADGE_RATIO;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  drawCircle(ctx, size, fill, ring);

  const glyph = await loadGlyph(icon);
  const glyphSize = GLYPH_SIZE * BADGE_RATIO;
  ctx.drawImage(glyph, (size - glyphSize) / 2, (size - glyphSize) / 2, glyphSize, glyphSize);

  return ctx.getImageData(0, 0, size, size);
}
