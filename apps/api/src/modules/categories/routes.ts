import { createRoute, z } from '@hono/zod-openapi';
import { categories } from '@placesgh/categories';
import { json } from '../../lib/responses';
import { createRouter } from '../../lib/router';

const CategorySchema = z
  .object({
    id: z.string(),
    name: z.string(),
    description: z.string().nullable(),
    attributes: z.array(z.string()),
  })
  .openapi('Category');

const route = createRoute({
  method: 'get',
  path: '/',
  tags: ['Categories and coverage'],
  summary: 'List categories',
  description: 'Every category id, for the `category` filter on `GET /v1/places`.',
  responses: { 200: json(z.object({ data: z.array(CategorySchema) }), 'All categories') },
});

const body = {
  data: categories.map((category) => ({
    id: category.id,
    name: category.name,
    description: category.description ?? null,
    attributes: category.attributes,
  })),
};

export const categoriesRoutes = createRouter().openapi(route, (c) => c.json(body, 200));
