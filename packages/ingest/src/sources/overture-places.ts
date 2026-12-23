// Overture Maps Places (mostly Meta, plus Microsoft, Foursquare, AllThePlaces),
// read from Overture's public S3 bucket with DuckDB. Licences vary per record.
import { DuckDBInstance } from '@duckdb/node-api';
import { agencyOf, type Denomination, denominationFromName, isGenericName } from '@placesgh/categories';
import { defineSource, type SourceRecord } from '../define-source';
import { metresBetween } from '../geo';
import { normalizeName } from '../match';
import { classifyOverture } from './classify-overture';

const RELEASE = process.env.OVERTURE_RELEASE ?? '2026-12-16.0';
const MIN_CONFIDENCE = 0.5;
const KEPT_FIELDS = ['brand', 'website', 'phone'] as const;

const REPEAT_RADIUS_M = 150;
const NAMED_BRANCH_REPEAT_RADIUS_M = 3000;

type OvertureRow = Record<string, unknown>;

// Facebook pages are often pinned to a town centre, so any point shared by 3+ places is dropped.
// `bbox` describes the extent of a source feature, not its representative point.
// Using its south-west corner placed every non-point feature at the wrong spot.
// Overture's GeoParquet `geometry` is already a DuckDB GEOMETRY, so read its
// actual longitude and latitude instead.
export const OVERTURE_QUERY = `
      WITH gh AS (
        SELECT id, names.primary AS name, array_to_string(taxonomy.hierarchy, ' > ') AS path,
          confidence, operating_status, ST_X(geometry) AS lng, ST_Y(geometry) AS lat,
          brand.names.primary AS brand, websites[1] AS website, phones[1] AS phone,
          sources[1].dataset AS dataset, sources[1].license AS license
        FROM read_parquet('s3://overturemaps-us-west-2/release/${RELEASE}/theme=places/type=place/*', hive_partitioning=1)
        WHERE bbox.xmin BETWEEN -3.27 AND 1.21 AND bbox.ymin BETWEEN 4.7 AND 11.18
          AND addresses[1].country = 'GH'
      )
      SELECT * FROM (SELECT *, count(*) OVER (PARTITION BY lng, lat) AS stacked FROM gh)
      WHERE stacked < 3 AND confidence >= ${MIN_CONFIDENCE}
        AND coalesce(operating_status, 'open') = 'open' AND name IS NOT NULL AND path IS NOT NULL`;

async function queryOverture(): Promise<OvertureRow[]> {
  const duckdb = await DuckDBInstance.create(':memory:');
  const connection = await duckdb.connect();

  await connection.run(
    `INSTALL httpfs; LOAD httpfs; INSTALL spatial; LOAD spatial; SET s3_region='us-west-2';`,
  );
  const reader = await connection.runAndReadAll(OVERTURE_QUERY);

  return reader.getRowObjectsJS();
}

function attributesOf(row: OvertureRow, name: string, category: string) {
  const attributes: Record<string, unknown> = {};

  for (const field of KEPT_FIELDS) {
    if (row[field]) attributes[field] = String(row[field]);
  }

  if (category === 'government.office') {
    const agency = agencyOf(name);
    if (agency) attributes.agency = agency;
  }

  if (category.startsWith('religion.')) {
    const denomination = denominationFromName(name);
    if (denomination) Object.assign(attributes, { denomination, denomination_from: 'name' });
  }

  return attributes;
}

function toRecord(row: OvertureRow, only?: string): SourceRecord | null {
  const name = String(row.name).trim();
  const category = classifyOverture(String(row.path), name);

  if (!category || (only && !category.startsWith(only))) return null;

  return {
    sourceId: String(row.id),
    name,
    category,
    location: { lat: Number(row.lat), lng: Number(row.lng) },
    attributes: attributesOf(row, name, category),
    license: row.license ? String(row.license) : undefined,
    url: `https://explore.overturemaps.org/#16/${row.lat}/${row.lng}`,
    raw: { path: row.path, confidence: row.confidence, dataset: row.dataset },
  };
}

const confidenceOf = (record: SourceRecord) => Number((record.raw as { confidence: number }).confidence);

// A church branch with a name of its own is one church, however many pins Overture has for it.
function repeatRadius(record: SourceRecord): number {
  const body = record.attributes?.denomination as Denomination | undefined;

  return body && !isGenericName(record.name, body) ? NAMED_BRANCH_REPEAT_RADIUS_M : REPEAT_RADIUS_M;
}

// Overture often lists one place twice; the more confident copy wins.
function withoutRepeats(records: SourceRecord[]): SourceRecord[] {
  const byConfidence = records.toSorted((a, b) => confidenceOf(b) - confidenceOf(a));
  const keptByName = new Map<string, SourceRecord[]>();
  const kept: SourceRecord[] = [];

  for (const record of byConfidence) {
    const key = `${record.category}|${normalizeName(record.name)}`;
    const sameName = keptByName.get(key) ?? [];
    const radius = repeatRadius(record);

    if (sameName.some((other) => metresBetween(other.location, record.location) < radius)) continue;

    sameName.push(record);
    keptByName.set(key, sameName);
    kept.push(record);
  }

  return kept;
}

async function readOverture(only?: string): Promise<SourceRecord[]> {
  const rows = await queryOverture();
  const records = rows.map((row) => toRecord(row, only)).filter((record) => record !== null);

  return withoutRepeats(records);
}

export default defineSource({
  id: 'overture',
  name: 'overture-places',
  description: `Places in Ghana from Overture Maps (release ${RELEASE})`,
  license: 'CDLA-Permissive-2.0',
  baseConfidence: 0.45,
  holdBackWithin: 30,
  fetch: () => readOverture(),
});

export const overtureWorship = defineSource({
  id: 'overture',
  name: 'overture-worship',
  description: `Churches and mosques in Ghana from Overture Maps (release ${RELEASE})`,
  license: 'CDLA-Permissive-2.0',
  baseConfidence: 0.45,
  holdBackWithin: 30,
  fetch: () => readOverture('religion.'),
});
