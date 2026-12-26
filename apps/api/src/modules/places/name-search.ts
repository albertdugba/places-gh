// A search that names a church body ("icgc", "church of pentecost kasoa") finds
// every branch, whatever each is called, narrowed by the other words matching
// the branch's name or area.
import { denominationSearch } from '@placesgh/categories';
import { places } from '@placesgh/db';
import { and, or, type SQL, sql } from 'drizzle-orm';
import { containsPattern } from '../../lib/like';
import { spellOutSchool } from './school-search';

export type NameSearch = {
  condition: SQL;
  rank: SQL<number>;
};

const hasAltNames = sql`${places.altNames} <> '{}'`;

const TRIGRAM_LENGTH = 3;

/** Two letters hold no trigram, so ILIKE reads every name; similar names are looked up apart, to still use the index. */
function similarName(query: string): SQL {
  if (query.length >= TRIGRAM_LENGTH) return sql`${places.name} % ${query}`;

  return sql`${places.id} IN (SELECT other.id FROM places other WHERE other.name % ${query})`;
}

// Alternative names count too, so "Korle-Bu" finds Korle Bu.
function nameMatches(query: string): SQL {
  const pattern = containsPattern(query);

  return or(
    sql`${places.name} ILIKE ${pattern}`,
    similarName(query),
    sql`(${hasAltNames} AND EXISTS (SELECT 1 FROM unnest(${places.altNames}) a WHERE a ILIKE ${pattern} OR a % ${query}))`,
  )!;
}

const inChurchBody = (denominations: string[]) =>
  sql`${places.attributes}->>'denomination' = ANY(string_to_array(${denominations.join(',')}, ','))`;

// Word starts only, so "osu" finds Osu and not Akyem Afosu. COALESCE makes a
// place with no neighbourhood a miss rather than unknown.
function areaMatches(words: string): SQL {
  const wordStart = `\\m${words.replace(/[^a-z0-9 ]/g, '')}`;
  const localityIds = sql`(SELECT id FROM localities WHERE name ~* ${wordStart})`;

  return sql`COALESCE(${places.name} ~* ${wordStart} OR ${places.neighbourhoodId} IN ${localityIds}
          OR ${places.localityId} IN ${localityIds}
          OR ${places.districtId} IN (SELECT id FROM admin_areas WHERE name ~* ${wordStart}), false)`;
}

const nameSimilarity = (query: string) =>
  sql<number>`(CASE WHEN ${hasAltNames}
          THEN GREATEST(similarity(${places.name}, ${query}), (SELECT max(similarity(a, ${query})) FROM unnest(${places.altNames}) a))
          ELSE similarity(${places.name}, ${query}) END)::float8`;

const areaFirst = (areaHit: SQL, similarity: SQL) => sql<number>`(CASE WHEN ${areaHit} THEN 2 ELSE 0 END + ${similarity})`;

export function nameSearch(query: string): NameSearch {
  const school = spellOutSchool(query);

  if (school) {
    return {
      condition: or(nameMatches(query), nameMatches(school))!,
      rank: sql<number>`GREATEST(${nameSimilarity(query)}, ${nameSimilarity(school)})`,
    };
  }

  const church = denominationSearch(query);
  const similarity = nameSimilarity(query);

  if (!church) return { condition: nameMatches(query), rank: similarity };

  const inBody = inChurchBody(church.denominations);

  if (!church.rest) return { condition: or(nameMatches(query), inBody)!, rank: similarity };

  // The fuzzy match is too loose here ("icgc osu" resembles every "ICGC"), so
  // only the exact phrase in the name counts besides the area.
  const areaHit = areaMatches(church.rest);
  const condition = or(sql`${places.name} ILIKE ${containsPattern(query)}`, and(inBody, areaHit))!;

  return { condition, rank: areaFirst(areaHit, similarity) };
}
