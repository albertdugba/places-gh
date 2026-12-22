import type { getDistrict, getLocality, listRegions, whereIs } from './repository';

type RegionRow = Awaited<ReturnType<typeof listRegions>>[number];
type DistrictRow = NonNullable<Awaited<ReturnType<typeof getDistrict>>>;
type LocalityRow = NonNullable<Awaited<ReturnType<typeof getLocality>>>;
type WhereRow = Awaited<ReturnType<typeof whereIs>>;

export const toRegion = (row: RegionRow) => ({
  id: row.id,
  name: row.name,
  slug: row.slug,
  capital: row.capital,
  district_count: row.districtCount,
});

export const toDistrict = (row: DistrictRow) => ({
  id: row.id,
  name: row.name,
  slug: row.slug,
  type: row.type,
  capital: row.capital,
  region: row.regionId ? { id: row.regionId, name: row.regionName! } : null,
  valid_from: row.validFrom,
  valid_to: row.validTo,
  ...(row.boundary ? { boundary: JSON.parse(row.boundary) as Record<string, unknown> } : {}),
});

export const toLocality = (row: LocalityRow) => ({
  id: row.id,
  name: row.name,
  type: row.type,
  location: { lat: row.lat, lng: row.lng },
  population: row.population,
  region: row.regionId ? { id: row.regionId, name: row.regionName! } : null,
  district: row.districtId ? { id: row.districtId, name: row.districtName!, type: row.districtType } : null,
  parent: row.parentId ? { id: row.parentId, name: row.parentName! } : null,
});

const nearestLocality = (locality: WhereRow['locality']) =>
  locality
    ? { id: locality.id, name: locality.name, type: locality.type, distance_m: Math.round(locality.distance) }
    : null;

const nearestNeighbourhood = (neighbourhood: WhereRow['neighbourhood']) =>
  neighbourhood
    ? { id: neighbourhood.id, name: neighbourhood.name, distance_m: Math.round(neighbourhood.distance) }
    : null;

export const toWhere = (lat: number, lng: number, where: WhereRow) => ({
  location: { lat, lng },
  region: where.region,
  district: where.district
    ? { id: where.district.id, name: where.district.name, type: where.district.type }
    : null,
  locality: nearestLocality(where.locality),
  neighbourhood: nearestNeighbourhood(where.neighbourhood),
});
