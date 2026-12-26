import { z } from '@hono/zod-openapi';
import { defineCollection } from './define';
import { describe } from './params';

const BRAND_MIN = 2;
const BRAND_MAX = 60;

const brandParam = {
  brand: z.string().trim().min(BRAND_MIN).max(BRAND_MAX).optional().openapi({
    description: 'Fuel brand or operator, matched loosely: `goil`, `shell`, `total`, `star oil`.',
    example: 'goil',
  }),
};

export const fuelStations = defineCollection({
  path: '/fuel-stations',
  tag: 'Fuel',
  summary: 'Fuel and petrol stations',
  description: describe('Petrol and diesel filling stations. Filter by brand with `brand=goil`.'),
  base: { category: 'transport.fuel_station' },
  query: brandParam,
  filters: (query) => ({ brand: query.brand }),
});
