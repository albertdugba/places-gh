import { defineSource } from '../define-source';
import { type OsmPlace, type Tags, toOsmRecords } from './osm-records';
import { overpassGhana, pickTags } from './overpass';

const KEPT_TAGS = ['operator', 'brand', 'network', 'opening_hours', 'cash_in'] as const;

const CATEGORY_BY_AMENITY: Record<string, string> = {
  bank: 'finance.bank',
  atm: 'finance.atm',
  bureau_de_change: 'finance.forex_bureau',
};

const QUERY = `nwr["amenity"~"^(bank|atm|bureau_de_change)$"](area.gh);`;

function nameOf(tags: Tags, category: string): string | undefined {
  const brand = tags.brand ?? tags.operator;

  if (tags.name !== undefined) return tags.name;
  if (category !== 'finance.atm') return brand;

  return brand ? `${brand} ATM` : 'ATM';
}

function describeFinance(tags: Tags): OsmPlace | null {
  const category = CATEGORY_BY_AMENITY[tags.amenity ?? ''];
  if (!category) return null;

  const name = nameOf(tags, category);
  if (!name) return null;

  return { name, category, attributes: pickTags(tags, KEPT_TAGS) };
}

export default defineSource({
  id: 'osm',
  name: 'osm-finance',
  description: 'Banks, ATMs and forex bureaus in Ghana from OpenStreetMap',
  license: 'ODbL-1.0',
  baseConfidence: 0.6,
  fetch: async () => toOsmRecords(await overpassGhana(QUERY), describeFinance),
});
