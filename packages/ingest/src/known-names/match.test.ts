import assert from 'node:assert/strict';
import { test } from 'vitest';
import { createNameLookup } from './match';

const lookup = createNameLookup([
  { kind: 'shs', names: ["St. Mary's Senior High School"], altNames: ['Merries'], wikidata: [], region: 'Greater Accra' },
]);

const school = { name: 'St Mary’s Senior High School', category: 'education.school.shs', region: 'Greater Accra' };

test('finds a school however its name is punctuated', () => {
  assert.deepEqual(lookup(school), ['Merries']);
});

test('leaves out a same-named place in another region or of another kind', () => {
  assert.deepEqual(lookup({ ...school, region: 'Volta' }), []);
  assert.deepEqual(lookup({ ...school, category: 'education.school.basic' }), []);
});
