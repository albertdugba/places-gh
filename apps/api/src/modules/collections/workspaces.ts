import { z } from '@hono/zod-openapi';
import { defineCollection } from './define';
import { categoriesOf, describe, listOf } from './params';

const TAG = 'Workspaces and venues';

const BRAND_MIN = 2;
const BRAND_MAX = 60;

const WORKSPACE_TYPES = {
  coworking: 'business.coworking',
  hub: 'business.hub',
  event_space: 'business.event_space',
} as const;

const WORKSPACE_KEYS = Object.keys(WORKSPACE_TYPES);

export const workspaces = defineCollection({
  path: '/workspaces',
  tag: TAG,
  summary: 'Coworking spaces, hubs and event venues',
  description: describe(
    'Coworking and serviced offices, innovation and startup hubs (incubators, accelerators and maker',
    'spaces), and meeting and event spaces (conference and convention centres, event venues and',
    'banquet halls).',
    '',
    'Narrow with `type`: `type=coworking`, or `type=hub,event_space`.',
  ),
  base: { categories: Object.values(WORKSPACE_TYPES) },
  query: {
    type: listOf(WORKSPACE_KEYS, 'type')
      .optional()
      .openapi({ description: `One or more of: ${WORKSPACE_KEYS.join(', ')}.`, example: 'coworking' }),
    brand: z.string().trim().min(BRAND_MIN).max(BRAND_MAX).optional().openapi({
      description: 'Operator or brand name, matched loosely: `impact hub`, `regus`.',
      example: 'hub',
    }),
  },
  filters: (query) => ({ ...categoriesOf(WORKSPACE_TYPES, query.type), brand: query.brand }),
});
