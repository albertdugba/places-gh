// Districts are matched by Wikidata id, so re-imports update rows in place,
// and a district missing from a new import is retired, never deleted.
import { adminAreas, type Db, newDistrictId } from '@placesgh/db';
import { and, eq, isNull, notInArray, sql } from 'drizzle-orm';
import { type OverpassElement, overpassGhana } from '../sources/overpass';
import type { TaskResult } from '../task';
import { DISTRICT_CAPITALS } from './district-capitals';

const BOUNDARY_ROLES = new Set(['outer', 'inner', '']);

function boundarySql(element: OverpassElement) {
  const lines = (element.members ?? [])
    .filter((member) => member.type === 'way' && member.geometry && BOUNDARY_ROLES.has(member.role))
    .map((member) => member.geometry!.map((point) => [point.lon, point.lat]));

  const geojson = JSON.stringify({ type: 'MultiLineString', coordinates: lines });

  return sql`ST_Multi(ST_CollectionExtract(ST_MakeValid(
    ST_BuildArea(ST_SetSRID(ST_GeomFromGeoJSON(${geojson}), 4326))), 3))::geography`;
}

function assemblyTypeOf(name: string) {
  if (/metropolitan/i.test(name)) return 'metropolitan' as const;
  if (/municipal/i.test(name)) return 'municipal' as const;
  return 'district' as const;
}

const slugify = (name: string) =>
  name
    .toLowerCase()
    .replace(/\s+district$/i, '')
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-');

async function importRegionBoundaries(db: Db): Promise<number> {
  console.log('  fetching region boundaries…');
  const regions = await overpassGhana(
    `rel["boundary"="administrative"]["admin_level"="4"](area.gh);`,
    'out geom;',
  );

  let updated = 0;

  for (const element of regions) {
    const iso = element.tags?.['ISO3166-2'];
    if (!iso) continue;

    const rows = await db
      .update(adminAreas)
      .set({
        boundary: boundarySql(element),
        osmId: `relation/${element.id}`,
        wikidataId: element.tags?.wikidata ?? null,
      })
      .where(and(eq(adminAreas.id, iso), eq(adminAreas.level, 'region')))
      .returning({ id: adminAreas.id });

    updated += rows.length;
  }

  return updated;
}

function districtValues(element: OverpassElement, name: string, wikidataId: string) {
  return {
    name,
    slug: slugify(name),
    assemblyType: assemblyTypeOf(name),
    capital: DISTRICT_CAPITALS[wikidataId] ?? null,
    osmId: `relation/${element.id}`,
    boundary: boundarySql(element),
    validTo: null,
  };
}

async function findDistrictId(db: Db, wikidataId: string): Promise<string | undefined> {
  const [existing] = await db
    .select({ id: adminAreas.id })
    .from(adminAreas)
    .where(eq(adminAreas.wikidataId, wikidataId));

  return existing?.id;
}

async function importDistrictBoundaries(db: Db) {
  console.log('  fetching district boundaries…');
  const districts = await overpassGhana(
    `rel["boundary"="administrative"]["admin_level"="6"](area.gh);`,
    'out geom;',
  );

  let added = 0;
  let updated = 0;
  const seenWikidataIds: string[] = [];

  for (const element of districts) {
    const name = element.tags?.name?.trim();
    const wikidataId = element.tags?.wikidata;
    if (!name || !wikidataId) continue;

    seenWikidataIds.push(wikidataId);

    const values = districtValues(element, name, wikidataId);
    const existingId = await findDistrictId(db, wikidataId);

    if (existingId) {
      await db.update(adminAreas).set(values).where(eq(adminAreas.id, existingId));
      updated++;
    } else {
      await db.insert(adminAreas).values({ id: newDistrictId(), level: 'district', wikidataId, ...values });
      added++;
    }
  }

  return { added, updated, seenWikidataIds };
}

async function linkDistrictsToRegions(db: Db) {
  await db.execute(sql`
    UPDATE admin_areas d SET parent_id = r.id
    FROM admin_areas r
    WHERE d.level = 'district' AND r.level = 'region'
      AND ST_Covers(r.boundary::geometry, ST_PointOnSurface(d.boundary::geometry))
      AND d.parent_id IS DISTINCT FROM r.id`);
}

async function retireMissingDistricts(db: Db, seenWikidataIds: string[]): Promise<number> {
  if (!seenWikidataIds.length) return 0;

  const retired = await db
    .update(adminAreas)
    .set({ validTo: sql`CURRENT_DATE` })
    .where(
      and(
        eq(adminAreas.level, 'district'),
        isNull(adminAreas.validTo),
        notInArray(adminAreas.wikidataId, seenWikidataIds),
      ),
    )
    .returning({ id: adminAreas.id });

  return retired.length;
}

async function countCurrentDistricts(db: Db) {
  const [counts] = await db.execute<{
    metropolitan: number;
    municipal: number;
    district: number;
    orphan: number;
  }>(sql`
    SELECT count(*) FILTER (WHERE assembly_type = 'metropolitan')::int AS metropolitan,
           count(*) FILTER (WHERE assembly_type = 'municipal')::int AS municipal,
           count(*) FILTER (WHERE assembly_type = 'district')::int AS district,
           count(*) FILTER (WHERE parent_id IS NULL)::int AS orphan
    FROM admin_areas WHERE level = 'district' AND valid_to IS NULL`);

  return counts;
}

export async function importBoundaries(db: Db): Promise<TaskResult> {
  const regionsUpdated = await importRegionBoundaries(db);
  const districts = await importDistrictBoundaries(db);

  await linkDistrictsToRegions(db);

  const retired = await retireMissingDistricts(db, districts.seenWikidataIds);
  const counts = await countCurrentDistricts(db);

  return {
    regions_with_boundary: regionsUpdated,
    districts_added: districts.added,
    districts_updated: districts.updated,
    districts_retired: retired,
    metropolitan: counts?.metropolitan ?? 0,
    municipal: counts?.municipal ?? 0,
    district: counts?.district ?? 0,
    districts_without_region: counts?.orphan ?? 0,
  };
}
