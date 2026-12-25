import assert from 'node:assert/strict';
import { describe, test } from 'vitest';
import { describeFuel } from './osm-fuel';

describe('describeFuel', () => {
  test('names a station from its own name, else its brand, else a generic label', () => {
    assert.equal(describeFuel({ amenity: 'fuel', name: 'Shell Spintex Road' })?.name, 'Shell Spintex Road');
    assert.equal(describeFuel({ amenity: 'fuel', brand: 'Goil' })?.name, 'Goil fuel station');
    assert.equal(describeFuel({ amenity: 'fuel' })?.name, 'Fuel station');
  });

  test('classifies a fuel station as transport.fuel_station', () => {
    assert.equal(describeFuel({ amenity: 'fuel', brand: 'Goil' })?.category, 'transport.fuel_station');
  });

  test('ignores anything that is not a fuel station', () => {
    assert.equal(describeFuel({ amenity: 'bank', name: 'GCB' }), null);
  });
});
