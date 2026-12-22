import { z } from '@hono/zod-openapi';
import { CHRISTIAN_DENOMINATIONS, DENOMINATIONS, MUSLIM_DENOMINATIONS } from '@placesgh/categories';
import { defineCollection } from './define';
import { EXAMPLES } from './examples';
import { describe, listOf, nonEmptyKeys, splitList } from './params';

const CHRISTIAN = nonEmptyKeys(CHRISTIAN_DENOMINATIONS);

const denominationList = CHRISTIAN.map((key) => `\`${key}\` (${DENOMINATIONS[key].name})`).join(', ');

export const churches = defineCollection({
  path: '/churches',
  tag: 'Places of worship',
  summary: 'Churches',
  description: describe(
    'Churches of every denomination. Filter with `denomination=methodist`, or several:',
    '`denomination=catholic,anglican`.',
    '',
    `Denominations: ${denominationList}.`,
    '',
    'The denomination comes from the church’s name when it is specific (“ICGC Christ Temple”),',
    'otherwise from OpenStreetMap’s tag. `attributes.denomination_from` says which (`name` or `tag`).',
  ),
  base: { category: 'religion.church' },
  example: EXAMPLES.churches,
  query: {
    denomination: listOf(CHRISTIAN, 'denomination')
      .optional()
      .openapi({ description: 'One or more, comma-separated.', example: 'methodist,presbyterian' }),
  },
  filters: (query) => (query.denomination ? { denominations: splitList(query.denomination) } : {}),
});

export const mosques = defineCollection({
  path: '/mosques',
  tag: 'Places of worship',
  summary: 'Mosques',
  description: describe('Mosques across Ghana.'),
  base: { category: 'religion.mosque' },
  example: EXAMPLES.mosques,
  query: {
    denomination: z
      .enum(nonEmptyKeys(MUSLIM_DENOMINATIONS))
      .optional()
      .openapi({ description: 'Where known.', example: 'sunni' }),
  },
  filters: (query) => (query.denomination ? { denominations: [query.denomination] } : {}),
});
