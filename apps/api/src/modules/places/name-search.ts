// A search that names a church body ("icgc", "church of pentecost kasoa") finds
// every branch, whatever each is called, narrowed by the other words matching
// the branch's name or area.
import { denominationSearch } from '@placesgh/categories';
import { adminAreas, localities, places } from '@placesgh/db';
import { and, or, type SQL, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { containsPattern } from '../../lib/like';
import { spellOutSchool } from './school-search';

export const district = alias(adminAreas, 'district');
export const locality = alias(localities, 'locality');
export const neighbourhood = alias(localities, 'neighbourhood');

export type NameSearch = {
  condition: SQL;
  areaHit?: SQL;
};

// Alternative names count too, so "Korle-Bu" finds Korle Bu.
function nameMatches(query: string): SQL {
  const pattern = containsPattern(query);

  return or(
    sql`${places.name} ILIKE ${pattern}`,
    sql`${places.name} % ${query}`,
    sql`EXISTS (SELECT 1 FROM unnest(${places.altNames}) a WHERE a ILIKE ${pattern} OR a % ${query})`,
  )!;
}

const inChurchBody = (denominations: string[]) =>
  sql`${places.attributes}->>'denomination' = ANY(string_to_array(${denominations.join(',')}, ','))`;

// Word starts only, so "osu" finds Osu and not Akyem Afosu. COALESCE makes a
// place with no neighbourhood a miss rather than unknown, which would sort first.
function areaMatches(words: string): SQL {
  const wordStart = `\\m${words.replace(/[^a-z0-9 ]/g, '')}`;

  return sql`COALESCE(${places.name} ~* ${wordStart} OR ${neighbourhood.name} ~* ${wordStart}
          OR ${locality.name} ~* ${wordStart} OR ${district.name} ~* ${wordStart}, false)`;
}

export function nameSearch(query: string): NameSearch {
  const school = spellOutSchool(query);

  if (school) return { condition: or(nameMatches(query), nameMatches(school))! };

  const church = denominationSearch(query);

  if (!church) return { condition: nameMatches(query) };

  const inBody = inChurchBody(church.denominations);

  if (!church.rest) return { condition: or(nameMatches(query), inBody)! };

  // The fuzzy match is too loose here ("icgc osu" resembles every "ICGC"), so
  // only the exact phrase in the name counts besides the area.
  const areaHit = areaMatches(church.rest);
  const condition = or(sql`${places.name} ILIKE ${containsPattern(query)}`, and(inBody, areaHit))!;

  return { condition, areaHit };
}

const similarityTo = (query: string) =>
  sql`GREATEST(similarity(${places.name}, ${query}),
          COALESCE((SELECT max(similarity(a, ${query})) FROM unnest(${places.altNames}) a), 0))`;

export function nameSimilarity(query: string): SQL {
  const school = spellOutSchool(query);

  return school ? sql`GREATEST(${similarityTo(query)}, ${similarityTo(school)})` : similarityTo(query);
}
