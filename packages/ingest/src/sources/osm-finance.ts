import { defineSource } from '../define-source';
import { type OsmPlace, type Tags, toOsmRecords } from './osm-records';
import { overpassGhana, pickTags } from './overpass';

const KEPT_TAGS = ['operator', 'brand', 'network', 'cash_in'] as const;

const CATEGORY_BY_AMENITY: Record<string, string> = {
  bank: 'finance.bank',
  atm: 'finance.atm',
  bureau_de_change: 'finance.forex_bureau',
  mobile_money_agent: 'finance.mobile_money',
};

const QUERY = `nwr["amenity"~"^(bank|atm|bureau_de_change|mobile_money_agent)$"](area.gh);`;

// Many ATMs and mobile-money stands have no name of their own, so fall back to
// the operator/brand (MTN, Telecel, GCB…) and finally a generic label.
function nameOf(tags: Tags, category: string): string | undefined {
  const brand = tags.brand ?? tags.operator;

  if (tags.name !== undefined) return tags.name;
  if (category === 'finance.atm') return brand ? `${brand} ATM` : 'ATM';
  if (category === 'finance.mobile_money') return brand ? `${brand} mobile money` : 'Mobile money agent';

  return brand;
}

// Bank-specific facts derived from tags we already hold, only set when true.
// Contact details (phone/email/website) are added for every OSM place upstream.
function bankFlags(tags: Tags, name: string): Record<string, boolean> {
  const flags: Record<string, boolean> = {};

  if (/\bhead\s?(?:office|quarters)\b|\bhq\b/i.test(name)) flags.is_head_office = true;
  if (tags.atm === 'yes') flags.has_atm = true;

  return flags;
}

export function describeFinance(tags: Tags): OsmPlace | null {
  const category = CATEGORY_BY_AMENITY[tags.amenity ?? ''];
  if (!category) return null;

  const name = nameOf(tags, category);
  if (!name) return null;

  const flags = category === 'finance.bank' ? bankFlags(tags, name) : {};
  const attributes = { ...pickTags(tags, KEPT_TAGS), ...flags };

  return { name, category, attributes };
}

export default defineSource({
  id: 'osm',
  name: 'osm-finance',
  description: 'Banks, ATMs and forex bureaus in Ghana from OpenStreetMap',
  license: 'ODbL-1.0',
  baseConfidence: 0.6,
  fetch: async () => toOsmRecords(await overpassGhana(QUERY), describeFinance),
});
