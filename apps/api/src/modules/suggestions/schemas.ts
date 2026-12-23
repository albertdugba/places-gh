import { z } from '@hono/zod-openapi';
import { getCategory } from '@placesgh/categories';

const latitude = z.number().min(4.5).max(11.3);
const longitude = z.number().min(-3.4).max(1.3);

export const SuggestionBody = z
  .object({
    name: z.string().trim().min(2).max(120).openapi({ example: 'The Medipoint Pharmacy, Achimota' }),
    category: z
      .string()
      .refine((id) => !!getCategory(id), 'unknown category; see GET /v1/categories')
      .openapi({ example: 'health.pharmacy' }),
    location: z.object({ lat: latitude, lng: longitude }),
    digital_address: z
      .string()
      .trim()
      .regex(/^[A-Za-z][A-Za-z0-9]-?\d{3,5}-?\d{4}$/, 'expected a GhanaPostGPS address like GA-183-8164')
      .optional(),
    basis: z.enum(['works_there', 'visited', 'local_knowledge']).openapi({
      description:
        'How you know it is there. Copying from Google, Yandex or Apple Maps is not allowed: their terms forbid it.',
    }),
    note: z
      .string()
      .trim()
      .max(500)
      .optional()
      .openapi({
        description: 'Anything that helps the reviewer. Public: it appears on the review issue on GitHub.',
      }),
    contributor_name: z
      .string()
      .trim()
      .max(80)
      .optional()
      .openapi({
        description:
          'Shown as the source if the place is accepted. Leave out to stay anonymous. Never posted on GitHub.',
      }),
  })
  .openapi('SuggestionInput');

export type SuggestionInput = z.infer<typeof SuggestionBody>;

export const CheckQuery = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.string().optional(),
  lat: z.coerce.number().min(4.5).max(11.3),
  lng: z.coerce.number().min(-3.4).max(1.3),
});

export const SuggestionIdParam = z.object({ id: z.string().regex(/^gh_sg_[0-9a-z]{12}$/) });

export const DuplicateSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.string(),
  distance_m: z.number().int(),
  kind: z.enum(['place', 'suggestion']),
});

export const SuggestionSchema = z
  .object({
    id: z.string().openapi({ example: 'gh_sg_7k2m9q4x8w1z' }),
    name: z.string(),
    category: z.string(),
    status: z.enum(['pending', 'accepted', 'rejected']),
    review_note: z.string().nullable(),
    place_id: z.string().nullable().openapi({ description: 'The new place, once accepted.' }),
    created_at: z.string(),
  })
  .openapi('Suggestion');
