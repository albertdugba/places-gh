import { type SQL, sql } from 'drizzle-orm';
import { db } from './db';
import { type Projection, SCALE, toSvgPath } from './projection';

const PLACE_CELL_DEGREES = 0.04;
const SETTLEMENT_CELL_DEGREES = 0.06;

type Cell = { x: number; y: number; n: number };

async function countryOutline(projection: Projection) {
  const [country] = await db.execute<{ d: string }>(sql`
  SELECT ${toSvgPath(projection, sql`ST_Union(boundary::geometry)`)} AS d FROM admin_areas WHERE level = 'region'`);

  return country!.d;
}

function regionOutlines(projection: Projection) {
  return db.execute<{ id: string; name: string; d: string }>(sql`
  SELECT id, name, ${toSvgPath(projection, sql`boundary::geometry`)} AS d FROM admin_areas WHERE level = 'region' ORDER BY id`);
}

// Counts rows per grid cell, so the map draws one dot per cell instead of one per place.
function binIntoCells(
  { minLng, maxLat }: Projection,
  table: 'places' | 'localities',
  cell: number,
  where: SQL,
) {
  return db.execute<Cell>(sql`
    SELECT round(((floor(ST_X(location::geometry) / ${cell}) + 0.5) * ${cell} - ${minLng}) * ${SCALE})::int AS x,
           round((${maxLat} - (floor(ST_Y(location::geometry) / ${cell}) + 0.5) * ${cell}) * ${SCALE})::int AS y,
           count(*)::int AS n
    FROM ${sql.raw(table)} WHERE ${where} GROUP BY 1, 2`);
}

export async function buildMap(projection: Projection) {
  const country = await countryOutline(projection);
  const regions = await regionOutlines(projection);
  const places = await binIntoCells(projection, 'places', PLACE_CELL_DEGREES, sql`status = 'active'`);
  const settlements = await binIntoCells(
    projection,
    'localities',
    SETTLEMENT_CELL_DEGREES,
    sql`type IN ('city', 'town', 'village', 'hamlet')`,
  );

  return {
    origin: [projection.minLng, projection.maxLat],
    scale: SCALE,
    width: projection.width,
    height: projection.height,
    country,
    regions: regions.map((region) => ({ id: region.id, name: region.name, d: region.d })),
    places: places.map((cell) => [cell.x, cell.y, cell.n]),
    settlements: settlements.map((cell) => [cell.x, cell.y]),
  };
}
