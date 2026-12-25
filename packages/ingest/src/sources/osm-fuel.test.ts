import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeFuel } from './osm-fuel';

test('names an unnamed station from its brand', () => {
  const place = describeFuel({ amenity: 'fuel', brand: 'Goil' });

  assert.equal(place?.name, 'Goil fuel station');
  assert.equal(place?.category, 'transport.fuel_station');
  assert.equal(place?.attributes.brand, 'Goil');
});

test('keeps a station that has a name of its own', () => {
  const place = describeFuel({ amenity: 'fuel', name: 'Shell Spintex Road', operator: 'Vivo Energy' });

  assert.equal(place?.name, 'Shell Spintex Road');
  assert.equal(place?.attributes.operator, 'Vivo Energy');
});

test('falls back to a generic label when there is nothing else', () => {
  assert.equal(describeFuel({ amenity: 'fuel' })?.name, 'Fuel station');
});

test('ignores anything that is not a fuel station', () => {
  assert.equal(describeFuel({ amenity: 'bank', name: 'GCB' }), null);
});
