import { defineCollection } from './define';
import { describe } from './params';

export const libraries = defineCollection({
  path: '/libraries',
  tag: 'Libraries',
  summary: 'Public and academic libraries',
  description: describe(
    'Public, academic and community libraries. `attributes` carry what OpenStreetMap records:',
    '`internet_access` (and `internet_access:fee`), `operator`/`operator:type`, `air_conditioning`,',
    '`access`, `opening_hours`, `wheelchair` — handy for finding a study spot.',
  ),
  base: { category: 'civic.library' },
});

export const toilets = defineCollection({
  path: '/toilets',
  tag: 'Public toilets',
  summary: 'Public toilets',
  description: describe(
    'Public and paid toilets — the Ghanaian "W.C.". Many have no name, so they are listed as',
    '"Public toilet"; what matters is in `attributes`: `fee`/`charge`, `access`, `toilets:disposal`',
    '(flush, pit latrine…), `changing_table`, `drinking_water`, `wheelchair` and gender (`unisex`,',
    '`male`, `female`). Only what OpenStreetMap records is shown, so detail varies by place.',
  ),
  base: { category: 'civic.toilet' },
});
