import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SourceRecord } from '../define-source';
import { withoutDuplicateCourts } from './osm-public';

const court = (sourceId: string, name: string, lat: number, lng: number): SourceRecord => ({
  sourceId,
  name,
  category: 'justice.court',
  location: { lat, lng },
});

const names = (records: SourceRecord[]) => records.map((record) => record.sourceId);

test('drops an unnamed courthouse beside a named court', () => {
  const records = [
    court('node/1', 'Hohoe High Court', 7.1484, 0.4762),
    court('way/2', 'Courthouse', 7.14841, 0.47614),
  ];

  assert.deepEqual(names(withoutDuplicateCourts(records)), ['node/1']);
});

test('keeps one of two unnamed courthouses mapped at the same spot', () => {
  const records = [
    court('node/3', 'Courthouse', 6.07288, 1.03445),
    court('way/4', 'Courthouse', 6.07287, 1.03445),
  ];

  assert.deepEqual(names(withoutDuplicateCourts(records)), ['node/3']);
});

test('keeps an unnamed courthouse with no court nearby', () => {
  const records = [
    court('node/5', 'Goaso District Court', 6.80311, -2.51965),
    court('way/6', 'Courthouse', 6.80711, -2.51744),
  ];

  assert.deepEqual(names(withoutDuplicateCourts(records)), ['node/5', 'way/6']);
});

test('keeps named courts even when they are close together', () => {
  const records = [
    court('node/7', 'Labadi Motor Court, Accra', 5.5754, -0.1467),
    court('way/8', 'La District Magistrate Court', 5.57508, -0.14621),
  ];

  assert.deepEqual(names(withoutDuplicateCourts(records)), ['node/7', 'way/8']);
});
