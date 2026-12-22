import { getCategory } from '@placesgh/categories';
import type { SourceRecord } from './define-source';

// A rough box with a margin; exact boundary checks happen later in PostGIS.
const GHANA_BOUNDS = { minLng: -3.35, maxLng: 1.3, minLat: 4.6, maxLat: 11.25 };

function isInsideGhana({ lng, lat }: SourceRecord['location']): boolean {
  return (
    lng >= GHANA_BOUNDS.minLng &&
    lng <= GHANA_BOUNDS.maxLng &&
    lat >= GHANA_BOUNDS.minLat &&
    lat <= GHANA_BOUNDS.maxLat
  );
}

export function validate(record: SourceRecord): string | null {
  const { lng, lat } = record.location;

  if (!record.name.trim()) return 'missing name';
  if (!getCategory(record.category)) return `unknown category ${record.category}`;
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return 'invalid coordinates';
  if (!isInsideGhana(record.location)) return 'outside Ghana';

  return null;
}
