import { z } from '@hono/zod-openapi';
import { getCategory } from '@placesgh/categories';
import { PlaceIdParam } from '../places/schemas';

export const ISSUES = [
  'closed',
  'wrong_location',
  'wrong_name',
  'wrong_category',
  'duplicate',
  'other',
] as const;

// Each issue that changes a field needs the fix itself; "other" needs words.
const REQUIRED_FOR: Partial<Record<(typeof ISSUES)[number], 'name' | 'category' | 'location' | 'note'>> = {
  wrong_name: 'name',
  wrong_category: 'category',
  wrong_location: 'location',
  other: 'note',
};

export const ReportBody = z
  .object({
    issue: z.enum(ISSUES).openapi({
      description:
        '`closed`: shut for good. `wrong_location`: the pin is in the wrong spot. `wrong_name`, `wrong_category`: self-explanatory. `duplicate`: the same place appears twice. `other`: explain in `note`.',
    }),
    name: z
      .string()
      .trim()
      .min(2)
      .max(120)
      .optional()
      .openapi({ description: 'The right name, as on the sign. Required for `wrong_name`.' }),
    category: z
      .string()
      .refine((id) => !!getCategory(id), 'unknown category; see GET /v1/categories')
      .optional()
      .openapi({ description: 'The right category id. Required for `wrong_category`.' }),
    location: z
      .object({ lat: z.number().min(4.5).max(11.3), lng: z.number().min(-3.4).max(1.3) })
      .optional()
      .openapi({ description: 'Where it really is: the entrance. Required for `wrong_location`.' }),
    note: z
      .string()
      .trim()
      .max(500)
      .optional()
      .openapi({
        description:
          'Anything that helps the reviewer. Required for `other`. Public: it appears on the review issue on GitHub.',
      }),
  })
  .superRefine((body, ctx) => {
    const field = REQUIRED_FOR[body.issue];

    if (field && !body[field]) {
      ctx.addIssue({ code: 'custom', path: [field], message: `required when issue is ${body.issue}` });
    }
  })
  .openapi('ReportInput');

export type ReportInput = z.infer<typeof ReportBody>;

export const ReportPlaceParam = PlaceIdParam;

export const ReportIdParam = z.object({ id: z.string().regex(/^gh_rp_[0-9a-z]{12}$/) });

export const ReportSchema = z
  .object({
    id: z.string().openapi({ example: 'gh_rp_3n8v2k7q1m4x' }),
    place_id: z.string(),
    issue: z.enum(ISSUES),
    status: z.enum(['pending', 'accepted', 'rejected']),
    review_note: z.string().nullable(),
    created_at: z.string(),
  })
  .openapi('Report');
