// Shared by the importer and /v1/where so both place a point in the same town.
import { type SQL, sql } from 'drizzle-orm';

export const LOCALITY_RADIUS_M = { city: 15000, town: 5000, village: 2000, hamlet: 1000 } as const;
export const NEIGHBOURHOOD_RADIUS_M = 1500;

// Inlined as literals: bound parameters would reach Postgres typed as text.
const metres = (value: number) => sql.raw(String(value));

export const geoPoint = (lng: number, lat: number) =>
  sql`ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography`;

export const nearestLocalityId = (point: SQL) => sql`(
  SELECT l.id FROM localities l
  WHERE l.type IN ('city', 'town', 'village', 'hamlet')
    AND ST_DWithin(l.location, ${point}, ${metres(LOCALITY_RADIUS_M.city)})
    AND ST_Distance(l.location, ${point}) <= CASE l.type
      WHEN 'city' THEN ${metres(LOCALITY_RADIUS_M.city)}
      WHEN 'town' THEN ${metres(LOCALITY_RADIUS_M.town)}
      WHEN 'village' THEN ${metres(LOCALITY_RADIUS_M.village)}
      ELSE ${metres(LOCALITY_RADIUS_M.hamlet)} END
  ORDER BY l.location <-> ${point} LIMIT 1)`;

export const nearestNeighbourhoodId = (point: SQL) => sql`(
  SELECT l.id FROM localities l
  WHERE l.type IN ('suburb', 'neighbourhood', 'quarter')
    AND ST_DWithin(l.location, ${point}, ${metres(NEIGHBOURHOOD_RADIUS_M)})
  ORDER BY l.location <-> ${point} LIMIT 1)`;
