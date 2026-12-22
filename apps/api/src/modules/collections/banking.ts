import { z } from '@hono/zod-openapi';
import { defineCollection } from './define';
import { EXAMPLES } from './examples';
import { describe } from './params';

const bankParam = {
  bank: z.string().trim().min(2).max(60).optional().openapi({
    description: 'Bank name, matched loosely: `ecobank`, `gcb`, `absa`, `stanbic`.',
    example: 'ecobank',
  }),
};

export const banks = defineCollection({
  path: '/banks',
  tag: 'Banking',
  summary: 'Bank branches',
  description: describe('Bank branches. Filter by bank with `bank=gcb`.'),
  base: { category: 'finance.bank' },
  example: EXAMPLES.banks,
  query: bankParam,
  filters: (query) => ({ brand: query.bank }),
});

export const atms = defineCollection({
  path: '/atms',
  tag: 'Banking',
  summary: 'ATMs',
  description: describe(
    'ATMs. The most common use: `near=lat,lng` for the closest ATMs, optionally `bank=ecobank`.',
  ),
  base: { category: 'finance.atm' },
  example: EXAMPLES.atms,
  query: bankParam,
  filters: (query) => ({ brand: query.bank }),
});

export const forexBureaus = defineCollection({
  path: '/forex-bureaus',
  tag: 'Banking',
  summary: 'Forex bureaus',
  description: describe('Forex bureaus (bureaux de change).'),
  base: { category: 'finance.forex_bureau' },
});
