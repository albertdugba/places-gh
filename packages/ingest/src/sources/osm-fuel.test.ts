import assert from 'node:assert/strict';
import { describe, test } from 'vitest';
import { describeFuel } from './osm-fuel';

describe('describeFuel', () => {
  test('names a station from its own name, else its brand or operator', () => {
    const goil = describeFuel({ amenity: 'fuel', brand: 'Goil' });

    assert.equal(goil?.name, 'Goil');
    assert.equal(goil?.category, 'transport.fuel_station');
    assert.equal(describeFuel({ amenity: 'fuel', name: 'Shell Spintex Road' })?.name, 'Shell Spintex Road');
    assert.equal(describeFuel({ amenity: 'fuel', operator: 'Star Oil' })?.name, 'Star Oil');
  });

  test('holds back a station with no name, brand or operator', () => {
    assert.equal(describeFuel({ amenity: 'fuel' }), null);
  });

  test('ignores anything that is not a fuel station', () => {
    assert.equal(describeFuel({ amenity: 'bank', name: 'GCB' }), null);
  });
});
