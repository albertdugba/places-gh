import { describe, expect, it } from 'vitest';
import { describeFuel } from './osm-fuel';

describe('describeFuel', () => {
  it('names a station from its own name, else its brand, else a generic label', () => {
    expect(describeFuel({ amenity: 'fuel', name: 'Shell Spintex Road' })?.name).toBe('Shell Spintex Road');
    expect(describeFuel({ amenity: 'fuel', brand: 'Goil' })?.name).toBe('Goil fuel station');
    expect(describeFuel({ amenity: 'fuel' })?.name).toBe('Fuel station');
  });

  it('classifies a fuel station as transport.fuel_station', () => {
    expect(describeFuel({ amenity: 'fuel', brand: 'Goil' })?.category).toBe('transport.fuel_station');
  });

  it('ignores anything that is not a fuel station', () => {
    expect(describeFuel({ amenity: 'bank', name: 'GCB' })).toBeNull();
  });
});
