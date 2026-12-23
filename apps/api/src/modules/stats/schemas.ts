import { z } from '@hono/zod-openapi';

const count = () => z.number().int();

export const StatsSchema = z
  .object({
    places: count(),
    highlights: z.object({
      schools: count(),
      churches: count(),
      mosques: count(),
      banks: count(),
      atms: count(),
      forex_bureaus: count(),
      mobile_money: count(),
    }),
    by_category: z.record(z.string(), count()),
    areas: z.object({
      regions: count(),
      districts: count(),
      localities: count().openapi({ description: 'Cities, towns, villages and hamlets' }),
      neighbourhoods: count(),
    }),
    by_region: z.array(z.object({ id: z.string(), name: z.string(), places: count() })),
    updated_at: z.string().nullable().openapi({ description: 'When any place last changed.' }),
  })
  .openapi('Stats');
