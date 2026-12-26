import assert from 'node:assert/strict';
import { test } from 'vitest';
import { type AddressParts, addressLine } from './address';

const parts = (over: Partial<AddressParts>): AddressParts => ({
  neighbourhood: 'Airport Residential Area',
  locality: { name: 'Legon', type: 'town' },
  district: 'Ayawaso West Municipal District',
  region: 'Greater Accra',
  ...over,
});

// The locality is only the nearest town centre, which in a big city is often the wrong suburb.
test('names the district rather than the nearest town when the neighbourhood is known, but keeps a city', () => {
  assert.equal(addressLine(parts({})), 'Airport Residential Area, Ayawaso West, Greater Accra');
  assert.equal(
    addressLine(parts({ neighbourhood: 'Adum', locality: { name: 'Kumasi', type: 'city' }, region: 'Ashanti' })),
    'Adum, Kumasi, Ashanti',
  );
});

test('falls back to the town, then the district', () => {
  assert.equal(addressLine(parts({ neighbourhood: null })), 'Legon, Greater Accra');
  assert.equal(addressLine(parts({ neighbourhood: null, locality: null })), 'Ayawaso West, Greater Accra');
});

test('starts with the street, and never repeats a name', () => {
  assert.equal(
    addressLine(
      parts({ houseNumber: '14', street: 'Otu Adzin Road', neighbourhood: 'Tema', locality: { name: 'Tema', type: 'city' } }),
    ),
    '14 Otu Adzin Road, Tema, Greater Accra',
  );
});
