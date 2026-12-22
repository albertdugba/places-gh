import { sql } from 'drizzle-orm';
import type { Source, SourceRecord } from '../define-source';
import type { Candidate } from '../match';
import type { Tx } from './tx';

const SEARCH_RADIUS_M = 300;
const MAX_CANDIDATES = 20;

type CandidateRow = {
  place_id: string;
  name: string;
  alt_names: string[];
  category: string;
  distance: number;
  similarity: number;
  denomination: string | null;
};

const toCandidate = (row: CandidateRow): Candidate => ({
  placeId: row.place_id,
  name: row.name,
  altNames: row.alt_names ?? [],
  category: row.category,
  distance: row.distance,
  similarity: row.similarity,
  denomination: row.denomination,
});

// Nearby places that this source hasn't linked a record to yet.
export async function findCandidates(tx: Tx, source: Source, record: SourceRecord): Promise<Candidate[]> {
  const point = sql`ST_SetSRID(ST_MakePoint(${record.location.lng}, ${record.location.lat}), 4326)::geography`;

  const rows = await tx.execute<CandidateRow>(sql`
    SELECT p.id AS place_id, p.name, p.alt_names, p.category, p.attributes->>'denomination' AS denomination,
      ST_Distance(p.location, ${point})::float8 AS distance,
      GREATEST(
        similarity(p.name, ${record.name}),
        COALESCE((SELECT max(similarity(a, ${record.name})) FROM unnest(p.alt_names) a), 0)
      )::float8 AS similarity
    FROM places p
    WHERE p.status = 'active'
      AND ST_DWithin(p.location, ${point}, ${sql.raw(String(SEARCH_RADIUS_M))})
      AND NOT EXISTS (
        SELECT 1 FROM place_sources s WHERE s.place_id = p.id AND s.source = ${source.id}
      )
    ORDER BY p.location <-> ${point}
    LIMIT ${sql.raw(String(MAX_CANDIDATES))}`);

  return rows.map(toCandidate);
}
