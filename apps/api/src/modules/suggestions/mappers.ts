import type * as repo from './repository';
import type { SuggestionInput } from './schemas';

type SuggestionRow = NonNullable<Awaited<ReturnType<typeof repo.get>>>;
type CreatedRow = Awaited<ReturnType<typeof repo.create>>;

export const toSuggestion = (row: SuggestionRow) => ({
  id: row.id,
  name: row.name,
  category: row.category,
  status: row.status,
  review_note: row.reviewNote,
  place_id: row.placeId,
  created_at: row.createdAt.toISOString(),
});

export const toNewSuggestion = (row: CreatedRow, input: SuggestionInput, duplicates: repo.Nearby[]) => ({
  id: row.id,
  name: input.name,
  category: input.category,
  status: row.status,
  review_note: null,
  place_id: null,
  created_at: row.createdAt.toISOString(),
  possible_duplicates: duplicates,
});
