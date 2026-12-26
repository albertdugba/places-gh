import assert from 'node:assert/strict';
import { test } from 'vitest';
import { osmAltNames } from './osm-alt-names';

test('reads every name a place goes by, once, without repeating its own name', () => {
  const tags = { short_name: 'ATU', old_name: 'Accra Polytechnic; Accra Poly', alt_name: 'atu;Accra Technical University' };
  const place = { name: 'Accra Technical University', category: 'education.university.technical', attributes: {} };

  assert.deepEqual(osmAltNames(tags, place), ['atu', 'Accra Polytechnic', 'Accra Poly']);
});

// A bare body name on one branch would make a nearby branch look like the same church.
test('drops a church body name but keeps the branch name', () => {
  const tags = { alt_name: 'ICGC;Elorm Temple' };
  const place = { name: 'International Central Gospel Church', category: 'religion.church', attributes: { denomination: 'icgc' } };

  assert.deepEqual(osmAltNames(tags, place), ['Elorm Temple']);
});

test('drops the country, notes and names that only say the kind of place', () => {
  const tags = { nat_name: 'Ghana', reg_name: 'Accra', 'name:en': 'locations: near the junction', alt_name: 'CHPS compound' };
  const place = { name: 'Abisim Yeboah CHPS', category: 'health.chps', attributes: {} };

  assert.deepEqual(osmAltNames(tags, place), []);
});
