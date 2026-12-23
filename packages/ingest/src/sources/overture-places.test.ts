import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OVERTURE_QUERY } from './overture-places';

test('uses Overture feature geometry, not a bounding-box corner, for place coordinates', () => {
  assert.match(OVERTURE_QUERY, /ST_X\(geometry\) AS lng/);
  assert.match(OVERTURE_QUERY, /ST_Y\(geometry\) AS lat/);
  assert.doesNotMatch(OVERTURE_QUERY, /bbox\.xmin AS lng|bbox\.ymin AS lat/);
});
