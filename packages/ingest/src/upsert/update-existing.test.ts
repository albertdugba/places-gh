import assert from 'node:assert/strict';
import { describe, test } from 'vitest';
import type { SourceRecord } from '../define-source';
import { coreChange, type ExistingRecord, isUnchanged } from './update-existing';

const raw = { tags: { name: 'Medipoint Pharmacy' } };

const existing = (over: Partial<ExistingRecord> = {}): ExistingRecord => ({
  placeId: 'gh_pl_test',
  raw,
  name: 'Medipoint Pharmacy',
  altNames: [],
  category: 'health.pharmacy',
  location: { lat: 5.6, lng: -0.2 },
  attributes: {},
  digitalAddress: null,
  status: 'active',
  lockedFields: [],
  ...over,
});

const record = (over: Partial<SourceRecord> = {}): SourceRecord => ({
  sourceId: 'node/1',
  name: 'Medipoint Pharmacy',
  category: 'health.pharmacy',
  location: { lat: 5.6, lng: -0.2 },
  raw,
  ...over,
});

describe('coreChange', () => {
  test('a single-source place takes the name, category and location', () => {
    assert.deepEqual(Object.keys(coreChange(existing(), record(), false)), ['name', 'category', 'location']);
  });

  test('a reviewed correction keeps its fields', () => {
    const corrected = existing({ name: 'The Medipoint Pharmacy', lockedFields: ['name', 'location'] });

    assert.deepEqual(coreChange(corrected, record(), false), { category: 'health.pharmacy' });
  });

  test('a shared place takes nothing', () => {
    assert.deepEqual(coreChange(existing(), record(), true), {});
  });
});

describe('isUnchanged', () => {
  test('a locked name that differs from the source is not a change', () => {
    const corrected = existing({ name: 'The Medipoint Pharmacy', lockedFields: ['name'] });

    assert.equal(isUnchanged(corrected, record(), false), true);
  });

  test('an alternative name we do not have yet is a change, and a known one is not', () => {
    const named = record({ altNames: ['Medipoint Chemists'] });

    assert.equal(isUnchanged(existing(), named, true), false);
    assert.equal(isUnchanged(existing({ altNames: ['medipoint chemists'] }), named, true), true);
  });

  test('an unlocked name that differs is a change', () => {
    assert.equal(isUnchanged(existing({ name: 'Medipoint' }), record(), false), false);
  });

  test('a changed source coordinate is a change', () => {
    assert.equal(isUnchanged(existing(), record({ location: { lat: 5.61, lng: -0.2 } }), false), false);
  });
});
