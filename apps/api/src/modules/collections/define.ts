// A collection is a friendly endpoint for one kind of place, such as /v1/atms,
// with its own filters on top of the shared places query.
import { createRoute, z } from '@hono/zod-openapi';
import { errorResponses, json } from '../../lib/responses';
import { createRouter } from '../../lib/router';
import type { PlaceFilters } from '../places/repository';
import { commonQuery, PlaceListSchema } from '../places/schemas';
import { type CommonQuery, find } from '../places/service';

type Shape = Record<string, z.ZodType>;

type QueryOf<S extends Shape> = { [K in keyof S]: z.infer<S[K]> };

type Collection<S extends Shape> = {
  path: string;
  tag: string;
  summary: string;
  description: string;
  base: PlaceFilters;
  query?: S;
  example?: unknown;
  filters?: (query: QueryOf<S>) => PlaceFilters;
};

function exampleList(example: unknown) {
  return example ? { data: [example], next_cursor: null } : undefined;
}

export function defineCollection<S extends Shape>(collection: Collection<S>) {
  const route = createRoute({
    method: 'get',
    path: collection.path,
    tags: [collection.tag],
    summary: collection.summary,
    description: collection.description,
    request: { query: z.object({ ...(collection.query ?? ({} as S)), ...commonQuery }) },
    responses: {
      200: json(PlaceListSchema, 'Matching places', exampleList(collection.example)),
      400: errorResponses[400],
    },
  });

  return createRouter().openapi(route, async (c) => {
    const query = c.req.valid('query') as unknown as CommonQuery & QueryOf<S>;
    const filters = { ...collection.base, ...collection.filters?.(query) };

    return c.json(await find(query, filters), 200);
  });
}
