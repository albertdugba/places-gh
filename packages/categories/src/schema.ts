import { z } from 'zod';

export const categorySchema = z.object({
  id: z.string().regex(/^[a-z_]+(\.[a-z_]+)+$/, 'use dotted lowercase ids, e.g. finance.atm'),
  name: z.string().min(1),
  description: z.string().optional(),
  osm: z.record(z.string(), z.string()).optional(),
  attributes: z.array(z.string()).default([]),
});

export type Category = z.infer<typeof categorySchema>;
