import { sql } from 'drizzle-orm';
import { customType } from 'drizzle-orm/pg-core';

export type LngLat = { lng: number; lat: number };

const EWKB_HAS_SRID = 0x20000000;

function decodeEwkbPoint(hex: string): LngLat {
  const buffer = Buffer.from(hex, 'hex');
  const littleEndian = buffer.readUInt8(0) === 1;

  const geometryType = littleEndian ? buffer.readUInt32LE(1) : buffer.readUInt32BE(1);
  const coordinatesStart = geometryType & EWKB_HAS_SRID ? 9 : 5;

  const readDouble = (offset: number) =>
    littleEndian ? buffer.readDoubleLE(offset) : buffer.readDoubleBE(offset);

  return { lng: readDouble(coordinatesStart), lat: readDouble(coordinatesStart + 8) };
}

export const geographyPoint = customType<{ data: LngLat; driverData: string }>({
  dataType: () => 'geography(Point, 4326)',
  toDriver: ({ lng, lat }) => sql`ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography`,
  fromDriver: decodeEwkbPoint,
});

export const geographyMultiPolygon = customType<{ data: string; driverData: string }>({
  dataType: () => 'geography(MultiPolygon, 4326)',
});
