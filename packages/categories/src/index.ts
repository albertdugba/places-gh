import data from './generated/categories.json' with { type: 'json' };
import type { Category } from './schema';

export type { Category } from './schema';
export { categorySchema } from './schema';

export const categories: readonly Category[] = data as Category[];

const byId = new Map(categories.map((category) => [category.id, category]));

export function getCategory(id: string): Category | undefined {
  return byId.get(id);
}

// isInCategory('finance.atm', 'finance') is true.
export function isInCategory(id: string, prefix: string): boolean {
  return id === prefix || id.startsWith(`${prefix}.`);
}

export { branchLabel, denominationSearch, isGenericName } from './branches';
export {
  CHRISTIAN_DENOMINATIONS,
  DENOMINATION_KEYS,
  DENOMINATIONS,
  type Denomination,
  denominationFromName,
  inferDenomination,
  MUSLIM_DENOMINATIONS,
  normalizeDenomination,
} from './denominations';

export {
  AGENCIES,
  type Agency,
  agencyOf,
  COURT_LEVELS,
  type CourtLevel,
  courtLevel,
} from './public-services';
