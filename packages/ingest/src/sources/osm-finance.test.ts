import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeFinance } from './osm-finance';

test('flags a head office and a co-located ATM for a bank', () => {
  const place = describeFinance({ amenity: 'bank', name: 'GCB Bank Limited - Head Office', atm: 'yes' });

  assert.equal(place?.attributes.is_head_office, true);
  assert.equal(place?.attributes.has_atm, true);
});

test('leaves the bank flags unset for a plain branch', () => {
  const place = describeFinance({ amenity: 'bank', name: 'GCB Bank, Osu' });

  assert.equal(place?.attributes.is_head_office, undefined);
  assert.equal(place?.attributes.has_atm, undefined);
});

test('names an unnamed ATM from its brand; bank-only flags never apply', () => {
  const place = describeFinance({ amenity: 'atm', brand: 'GCB', atm: 'yes' });

  assert.equal(place?.name, 'GCB ATM');
  assert.equal(place?.attributes.has_atm, undefined);
  assert.equal(place?.attributes.is_head_office, undefined);
});
