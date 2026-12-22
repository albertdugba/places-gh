// The council writes addresses as "STREET…, TOWN, DISTRICT, Region".
import { clean } from './names';
import type { Licence, OurPharmacy } from './types';

export type Fit = 'street' | 'district' | 'region-only' | 'no';

// Naming one of these says little about which street a pharmacy is on.
const BIG_CITIES = new Set([
  'ACCRA',
  'KUMASI',
  'TEMA',
  'TAKORADI',
  'SEKONDI',
  'TAMALE',
  'CAPE COAST',
  'KOFORIDUA',
  'HO',
  'SUNYANI',
]);

const ASSEMBLY_ABBREVIATIONS: Record<string, string> = {
  AMA: 'ACCRA',
  KMA: 'KUMASI',
  TMA: 'TEMA',
  STMA: 'SEKONDI TAKORADI',
  CCMA: 'CAPE COAST',
  TAMA: 'TAMALE',
};

const MIN_PREFIX_LENGTH = 5;

const addressParts = (licence: Licence) =>
  licence.location
    .split(',')
    .map((part) => clean(part))
    .filter(Boolean);

// "Ledzokuku Municipal District" → "LEDZOKUKU"
function districtCore(name: string): string {
  const core = clean(name)
    .replace(/\b(METROPOLITAN|MUNICIPAL|DISTRICT|ASSEMBLY)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return ASSEMBLY_ABBREVIATIONS[core] ?? core;
}

// Spelling drifts at the end, e.g. ADENTA and ADENTAN.
function sameDistrict(a: string, b: string): boolean {
  if (a === b) return true;

  return Math.min(a.length, b.length) >= MIN_PREFIX_LENGTH && (a.startsWith(b) || b.startsWith(a));
}

const containsWord = (haystack: string, needle: string | null) =>
  !!needle && needle.length >= 3 && ` ${haystack} `.includes(` ${needle} `);

function ourTowns(ours: OurPharmacy): string[] {
  return [ours.neighbourhood, ours.locality]
    .map((town) => (town ? clean(town) : null))
    .filter((town): town is string => !!town && !BIG_CITIES.has(town));
}

export function samePlace(ours: OurPharmacy, licence: Licence): Fit {
  const parts = addressParts(licence);
  const region = parts.at(-1) ?? '';

  if (!ours.region || region !== clean(ours.region)) return 'no';

  const streetAndTown = parts.slice(0, -2).join(' ');
  if (ourTowns(ours).some((town) => containsWord(streetAndTown, town))) return 'street';

  const theirDistrict = districtCore(parts.at(-2) ?? '');
  if (ours.district && sameDistrict(districtCore(ours.district), theirDistrict)) return 'district';

  return 'region-only';
}

// A wholesale and a retail licence at the same street address are one outlet.
export function outletKey(licence: Licence): string {
  const parts = licence.location.split(',').map((part) =>
    clean(part)
      .replace(/\b(H ?NO|PLOT|NO|HSE|UNN)\b/g, '')
      .trim(),
  );

  return parts.slice(0, 2).join('|');
}
