import { type SQL, sql } from 'drizzle-orm';
import { db } from './db';

// 100 SVG units per degree, north at the top.
export const SCALE = 100;

export type Projection = { minLng: number; maxLat: number; width: number; height: number };

type Extent = { min_lng: number; max_lng: number; min_lat: number; max_lat: number };

export async function loadProjection(): Promise<Projection> {
  const [extent] = await db.execute<Extent>(sql`
  SELECT ST_XMin(e) AS min_lng, ST_XMax(e) AS max_lng, ST_YMin(e) AS min_lat, ST_YMax(e) AS max_lat
  FROM (SELECT ST_Extent(boundary::geometry) AS e FROM admin_areas WHERE level = 'region') t`);

  return {
    minLng: extent!.min_lng,
    maxLat: extent!.max_lat,
    width: Math.ceil((extent!.max_lng - extent!.min_lng) * SCALE),
    height: Math.ceil((extent!.max_lat - extent!.min_lat) * SCALE),
  };
}

const roundToTenth = (value: number) => Math.round(value * 10) / 10;

export const toXY = ({ minLng, maxLat }: Projection, lng: number, lat: number) => [
  roundToTenth((lng - minLng) * SCALE),
  roundToTenth((maxLat - lat) * SCALE),
];

export const kmToUnits = (km: number) => roundToTenth((km / 111) * SCALE);

// ST_AsSVG flips y, so y is scaled up and shifted by -maxLat: it lands as SCALE * (maxLat - lat).
export const toSvgPath = ({ minLng, maxLat }: Projection, geometry: SQL) =>
  sql`ST_AsSVG(ST_Affine(ST_SimplifyPreserveTopology(${geometry}, 0.01), ${SCALE}, 0, 0, ${SCALE}, ${-minLng * SCALE}, ${-maxLat * SCALE}), 0, 1)`;
