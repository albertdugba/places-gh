import assert from 'node:assert/strict';
import { describe, test } from 'vitest';
import { describeFuel } from './osm-fuel';

describe('describeFuel', () => {
  test('names a station from its own name, else its brand, else a generic label', () => {
    const goil = describeFuel({ amenity: 'fuel', brand: 'Goil' });

    assert.equal(goil?.name, 'Goil fuel station');
    assert.equal(goil?.category, 'transport.fuel_station');
    assert.equal(describeFuel({ amenity: 'fuel', name: 'Shell Spintex Road' })?.name, 'Shell Spintex Road');
    assert.equal(describeFuel({ amenity: 'fuel' })?.name, 'Fuel station');
  });

  test('ignores anything that is not a fuel station', () => {
    assert.equal(describeFuel({ amenity: 'bank', name: 'GCB' }), null);
  });
});
