import assert from 'node:assert/strict';
import { test } from 'node:test';
import { and } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { filterConditions, publishedLocationCondition } from './filters';

const dialect = new PgDialect();

test('normal results exclude single-source, unreviewed Overture coordinates', () => {
  const query = dialect.sqlToQuery(and(...filterConditions({}))!);

  assert.match(query.sql, /FROM place_sources source/);
  assert.match(query.sql, /source\.source = 'overture'/);
  assert.match(query.sql, /source\.source <> 'overture'/);
  assert.match(query.sql, /"places"\."verification" = 'unverified'/);
  assert.deepEqual(query.params, ['active']);
});

test('include_unverified removes the publication gate', () => {
  const query = dialect.sqlToQuery(and(...filterConditions({ includeUnverified: true }))!);

  assert.doesNotMatch(query.sql, /place_sources source/);
  assert.deepEqual(query.params, ['active']);
});

test('a place detail uses the same coordinate-publication rule', () => {
  const query = dialect.sqlToQuery(publishedLocationCondition());

  assert.match(query.sql, /NOT \(/);
  assert.match(query.sql, /"places"\."verification" = 'unverified'/);
  assert.deepEqual(query.params, []);
});
