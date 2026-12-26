import assert from 'node:assert/strict';
import { test } from 'vitest';
import { plusCode } from './plus-code';

test('matches the codes published in the Open Location Code test data', () => {
  assert.equal(plusCode(47.0000625, 8.0000625), '8FVC2222+22');
  assert.equal(plusCode(20.3701125, 2.782234375), '7FG49QCJ+2V');
  assert.equal(plusCode(-41.2730625, 174.7859375), '4VCPPQGP+Q9');
});
