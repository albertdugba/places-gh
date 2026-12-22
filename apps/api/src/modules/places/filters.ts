import { places } from '@placesgh/db';
import { eq, gte, inArray, like, or, type SQL, sql } from 'drizzle-orm';
import { containsPattern, escapeLike } from '../../lib/like';

export type PlaceFilters = {
  category?: string;
  categories?: readonly string[];
  regionId?: string;
  districtId?: string;
  localityId?: string;
  neighbourhoodId?: string;
  updatedSince?: Date;
  minConfidence?: number;
  denominations?: readonly string[];
  brand?: string;
  digitalAddress?: string;
  attributeIn?: Record<string, readonly string[]>;
};

const attribute = (key: string) => sql`${places.attributes}->>${key}`;

// 'finance' matches 'finance' itself and everything under it, such as 'finance.bank'.
function categoryConditions(filters: PlaceFilters): SQL[] {
  const conditions: SQL[] = [];

  if (filters.category) {
    conditions.push(
      or(eq(places.category, filters.category), like(places.category, `${escapeLike(filters.category)}.%`))!,
    );
  }

  if (filters.categories?.length) conditions.push(inArray(places.category, [...filters.categories]));

  return conditions;
}

function areaConditions(filters: PlaceFilters): SQL[] {
  const conditions: SQL[] = [];

  if (filters.regionId) conditions.push(eq(places.regionId, filters.regionId));
  if (filters.districtId) conditions.push(eq(places.districtId, filters.districtId));
  if (filters.localityId) conditions.push(eq(places.localityId, filters.localityId));
  if (filters.neighbourhoodId) conditions.push(eq(places.neighbourhoodId, filters.neighbourhoodId));

  return conditions;
}

function qualityConditions(filters: PlaceFilters): SQL[] {
  const conditions: SQL[] = [];

  if (filters.updatedSince) conditions.push(gte(places.updatedAt, filters.updatedSince));
  if (filters.minConfidence !== undefined) conditions.push(gte(places.confidence, filters.minConfidence));

  return conditions;
}

function brandCondition(brand: string): SQL {
  const pattern = containsPattern(brand);

  return or(
    sql`${places.attributes}->>'brand' ILIKE ${pattern}`,
    sql`${places.attributes}->>'operator' ILIKE ${pattern}`,
    sql`${places.name} ILIKE ${pattern}`,
  )!;
}

function attributeConditions(filters: PlaceFilters): SQL[] {
  const conditions: SQL[] = [];

  if (filters.denominations?.length) {
    conditions.push(inArray(sql`${places.attributes}->>'denomination'`, [...filters.denominations]));
  }

  if (filters.digitalAddress) conditions.push(eq(places.digitalAddress, filters.digitalAddress));

  for (const [key, values] of Object.entries(filters.attributeIn ?? {})) {
    if (values.length) conditions.push(inArray(attribute(key), [...values]));
  }

  if (filters.brand) conditions.push(brandCondition(filters.brand));

  return conditions;
}

export function filterConditions(filters: PlaceFilters): SQL[] {
  return [
    eq(places.status, 'active'),
    ...categoryConditions(filters),
    ...areaConditions(filters),
    ...qualityConditions(filters),
    ...attributeConditions(filters),
  ];
}
