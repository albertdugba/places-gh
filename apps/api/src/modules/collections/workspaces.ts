import { z } from '@hono/zod-openapi';
import { defineCollection } from './define';
import { describe } from './params';

const TAG = 'Workspaces and venues';

const BRAND_MIN = 2;
const BRAND_MAX = 60;

const brandParam = {
  brand: z.string().trim().min(BRAND_MIN).max(BRAND_MAX).optional().openapi({
    description: 'Operator or brand name, matched loosely: `impact hub`, `regus`.',
    example: 'hub',
  }),
};

export const coworking = defineCollection({
  path: '/coworking',
  tag: TAG,
  summary: 'Coworking spaces',
  description: describe('Shared and serviced offices with hot desks, private desks and meeting rooms to rent.'),
  base: { category: 'business.coworking' },
  query: brandParam,
  filters: (query) => ({ brand: query.brand }),
});

export const hubs = defineCollection({
  path: '/hubs',
  tag: TAG,
  summary: 'Innovation and startup hubs',
  description: describe('Technology hubs, incubators, accelerators and maker spaces for startups and entrepreneurs.'),
  base: { category: 'business.hub' },
  query: brandParam,
  filters: (query) => ({ brand: query.brand }),
});

export const eventSpaces = defineCollection({
  path: '/event-spaces',
  tag: TAG,
  summary: 'Meeting and event spaces',
  description: describe('Conference and convention centres, event venues and banquet halls for meetings and functions.'),
  base: { category: 'business.event_space' },
  query: brandParam,
  filters: (query) => ({ brand: query.brand }),
});
