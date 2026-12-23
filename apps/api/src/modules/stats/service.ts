import { isInCategory } from '@placesgh/categories';
import * as repo from './repository';

type CategoryCount = { category: string; count: number };

const total = (counts: CategoryCount[]) => counts.reduce((sum, row) => sum + row.count, 0);

const totalIn = (counts: CategoryCount[], prefix: string) =>
  total(counts.filter((row) => isInCategory(row.category, prefix)));

function highlights(counts: CategoryCount[]) {
  return {
    schools: totalIn(counts, 'education'),
    churches: totalIn(counts, 'religion.church'),
    mosques: totalIn(counts, 'religion.mosque'),
    banks: totalIn(counts, 'finance.bank'),
    atms: totalIn(counts, 'finance.atm'),
    forex_bureaus: totalIn(counts, 'finance.forex_bureau'),
    mobile_money: totalIn(counts, 'finance.mobile_money'),
  };
}

export async function stats() {
  const [byCategory, areas, byRegion] = await Promise.all([
    repo.countByCategory(),
    repo.countAreas(),
    repo.countByRegion(),
  ]);

  return {
    places: total(byCategory),
    highlights: highlights(byCategory),
    by_category: Object.fromEntries(byCategory.map((row) => [row.category, row.count])),
    areas: {
      regions: areas.regions,
      districts: areas.districts,
      localities: areas.localities,
      neighbourhoods: areas.neighbourhoods,
    },
    by_region: [...byRegion],
    updated_at: areas.updated_at ? new Date(areas.updated_at).toISOString() : null,
  };
}
