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
  summary: 'Bank, savings & loans and microfinance branches',
  description: describe(
    'Branches of banks, savings & loans and microfinance companies. Filter by institution with `bank=gcb`.',
  ),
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

export const mobileMoney = defineCollection({
  path: '/mobile-money',
  tag: 'Banking',
  summary: 'Mobile money agents',
  description: describe('Mobile money agents (MTN MoMo, Telecel Cash, AT Money).'),
  base: { category: 'finance.mobile_money' },
  query: bankParam,
  filters: (query) => ({ brand: query.bank }),
});
