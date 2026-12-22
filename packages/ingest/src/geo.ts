import type { LngLat } from '@placesgh/db';

const EARTH_RADIUS_M = 6_371_000;

// Flat-earth distance: accurate to well under 1% at the few kilometres it is used for.
export function metresBetween(a: LngLat, b: LngLat): number {
  const toRadians = Math.PI / 180;
  const x = (b.lng - a.lng) * toRadians * Math.cos(((a.lat + b.lat) / 2) * toRadians);
  const y = (b.lat - a.lat) * toRadians;

  return Math.sqrt(x * x + y * y) * EARTH_RADIUS_M;
}
