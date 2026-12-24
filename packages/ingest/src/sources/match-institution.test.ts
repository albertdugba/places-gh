import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createInstitutionMatcher, type Institution } from './match-institution';

const inst = (slug: string, type: string, aliases: string[]): Institution => ({
  slug,
  name: slug,
  type,
  logo: `/logos/${slug}.png`,
  aliases,
});

const match = createInstitutionMatcher([
  inst('first-bank', 'bank', ['First Bank', 'FirstBank', 'FBN']),
  inst('first-atlantic', 'bank', ['First Atlantic Bank', 'First Atlantic']),
  inst('first-national', 'bank', ['First National Bank', 'FNB']),
  inst('gtbank', 'bank', ['GT Bank', 'GTBank', 'Guaranty Trust', 'GTCO']),
  inst('uba', 'bank', ['UBA', 'United Bank for Africa']),
  inst('sinapi-aba', 'savings_loans', ['Sinapi Aba Savings and Loans', 'Sinapi Aba']),
]);

describe('institution matcher', () => {
  test('the longest alias wins, so First Atlantic/National beat First Bank', () => {
    assert.equal(match('First Atlantic Bank', null, '')?.slug, 'first-atlantic');
    assert.equal(match('First National Bank', null, '')?.slug, 'first-national');
    assert.equal(match('First Bank', null, '')?.slug, 'first-bank');
  });

  test('matches brand variants and abbreviations on the brand field', () => {
    assert.equal(match('GT Bank', null, '')?.slug, 'gtbank');
    assert.equal(match('GTCO', null, '')?.slug, 'gtbank');
    assert.equal(match('UBA', null, '')?.slug, 'uba');
    assert.equal(match(null, 'FirstBank', '')?.slug, 'first-bank');
  });

  test('a short abbreviation never matches inside a free-text name', () => {
    assert.equal(match(null, null, 'Cuba House Lodge'), null);
    assert.equal(match(null, null, 'Uganda Buildings'), null);
  });

  test('a long alias may match on the name when there is no brand', () => {
    assert.equal(match(null, null, 'Sinapi Aba agency office')?.slug, 'sinapi-aba');
  });

  test('returns null when nothing matches', () => {
    assert.equal(match('Totally Unknown Bank', null, 'Unknown'), null);
  });
});
