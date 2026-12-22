import { geoPoint, newSuggestionId, placeSuggestions } from '@placesgh/db';
import { eq, sql } from 'drizzle-orm';
import { db } from '../../lib/db';

export type Nearby = {
  id: string;
  name: string;
  category: string;
  distance_m: number;
  kind: 'place' | 'suggestion';
};

export type NewSuggestion = {
  name: string;
  category: string;
  lat: number;
  lng: number;
  digitalAddress: string | null;
  basis: 'works_there' | 'visited' | 'local_knowledge';
  note: string | null;
  contributorName: string | null;
  clientHash: string;
};

// Inside one of Ghana's regions: not the sea, not Togo.
export async function isInGhana(lat: number, lng: number): Promise<boolean> {
  const [row] = await db.execute<{ inside: boolean }>(sql`
    SELECT EXISTS (
      SELECT 1 FROM admin_areas
      WHERE level = 'region' AND valid_to IS NULL
        AND ST_Covers(boundary::geometry, ${geoPoint(lng, lat)}::geometry)
    ) AS inside`);

  return !!row?.inside;
}

export async function countRecentFrom(clientHash: string): Promise<number> {
  const [row] = await db.execute<{ n: number }>(sql`
    SELECT count(*)::int AS n FROM place_suggestions
    WHERE client_hash = ${clientHash} AND created_at > now() - interval '24 hours'`);

  return row?.n ?? 0;
}

// A similar name within 300 m, or anything of the same category within 40 m.
export async function possibleDuplicates(
  name: string,
  category: string,
  lat: number,
  lng: number,
): Promise<Nearby[]> {
  const point = geoPoint(lng, lat);

  return db.execute<Nearby>(sql`
    (SELECT id, name, category, round(ST_Distance(location, ${point}))::int AS distance_m, 'place' AS kind
     FROM places
     WHERE status = 'active' AND ST_DWithin(location, ${point}, 300)
       AND (similarity(name, ${name}) > 0.4 OR (category = ${category} AND ST_DWithin(location, ${point}, 40))))
    UNION ALL
    (SELECT id, name, category, round(ST_Distance(location, ${point}))::int, 'suggestion'
     FROM place_suggestions
     WHERE status = 'pending' AND ST_DWithin(location, ${point}, 300) AND similarity(name, ${name}) > 0.4)
    ORDER BY distance_m LIMIT 5`);
}

export async function create(suggestion: NewSuggestion) {
  const [row] = await db
    .insert(placeSuggestions)
    .values({
      id: newSuggestionId(),
      name: suggestion.name,
      category: suggestion.category,
      location: { lat: suggestion.lat, lng: suggestion.lng },
      digitalAddress: suggestion.digitalAddress,
      basis: suggestion.basis,
      note: suggestion.note,
      contributorName: suggestion.contributorName,
      clientHash: suggestion.clientHash,
    })
    .returning({
      id: placeSuggestions.id,
      status: placeSuggestions.status,
      createdAt: placeSuggestions.createdAt,
    });

  return row!;
}

export async function get(id: string) {
  const [row] = await db
    .select({
      id: placeSuggestions.id,
      name: placeSuggestions.name,
      category: placeSuggestions.category,
      status: placeSuggestions.status,
      reviewNote: placeSuggestions.reviewNote,
      placeId: placeSuggestions.placeId,
      createdAt: placeSuggestions.createdAt,
    })
    .from(placeSuggestions)
    .where(eq(placeSuggestions.id, id));

  return row;
}
