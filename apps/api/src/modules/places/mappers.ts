import { branchLabel, type Denomination } from '@placesgh/categories';
import type { getPlace, PlaceRow } from './repository';

type PlaceDetailRow = NonNullable<Awaited<ReturnType<typeof getPlace>>>;

const roundTo2 = (value: number) => Math.round(value * 100) / 100;

function displayName(row: PlaceRow): string {
  const denomination = row.attributes.denomination as Denomination | undefined;
  const area = row.neighbourhoodName ?? row.localityName;

  return branchLabel(row.name, denomination, area) ?? row.name;
}

function toArea(row: PlaceRow) {
  return {
    region: row.regionId ? { id: row.regionId, name: row.regionName! } : null,
    district: row.districtId ? { id: row.districtId, name: row.districtName!, type: row.districtType } : null,
    locality: row.localityId
      ? { id: row.localityId, name: row.localityName!, type: row.localityType! }
      : null,
    neighbourhood: row.neighbourhoodId ? { id: row.neighbourhoodId, name: row.neighbourhoodName! } : null,
  };
}

export function toPlace(row: PlaceRow) {
  return {
    id: row.id,
    name: row.name,
    display_name: displayName(row),
    alt_names: row.altNames,
    category: row.category,
    location: { lat: row.lat, lng: row.lng },
    area: toArea(row),
    digital_address: row.digitalAddress,
    attributes: row.attributes,
    image: row.image
      ? {
          url: row.image.url,
          source: row.image.source,
          license: row.image.license,
          attribution: row.image.attribution,
        }
      : null,
    status: row.status,
    verification: row.verification,
    confidence: roundTo2(row.confidence),
    last_verified_at: row.lastVerifiedAt?.toISOString() ?? null,
    updated_at: row.updatedAt.toISOString(),
    distance_m: row.distance === null ? null : Math.round(row.distance),
  };
}

const toSource = (source: PlaceDetailRow['sources'][number]) => ({
  source: source.source,
  source_id: source.sourceId,
  license: source.license,
  url: source.url,
  fetched_at: source.fetchedAt.toISOString(),
});

export function toPlaceDetail(row: PlaceDetailRow) {
  return { ...toPlace(row), sources: row.sources.map(toSource) };
}
