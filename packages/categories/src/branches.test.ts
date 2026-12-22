import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { branchLabel, denominationSearch, isGenericName } from './branches';
import { denominationFromName } from './denominations';

describe('generic branch names', () => {
  test('names that are only the denomination', () => {
    assert.ok(isGenericName('ICGC', 'icgc'));
    assert.ok(isGenericName('International Central Gospel Church', 'icgc'));
    assert.ok(isGenericName('ICGC Church', 'icgc'));
    assert.ok(isGenericName('pentecost', 'church_of_pentecost'));
    assert.ok(isGenericName('The Church of Pentecost', 'church_of_pentecost'));
    assert.ok(isGenericName('Methodist Church Ghana', 'methodist'));
    assert.ok(isGenericName('Seventh-Day Adventist Church', 'seventh_day_adventist'));
  });
  test('names that already say which branch', () => {
    assert.ok(!isGenericName('ICGC Christ Temple', 'icgc'));
    assert.ok(!isGenericName('ICGC, Anaji Assembly', 'icgc'));
    assert.ok(!isGenericName('Wesley Methodist Cathedral', 'methodist'));
    assert.ok(!isGenericName('Church of Pentecost - Noyem (New Building)', 'church_of_pentecost'));
    assert.ok(!isGenericName('Abomosu Assemblies Of God', 'assemblies_of_god'));
  });
  test('labels', () => {
    assert.equal(branchLabel('ICGC', 'icgc', 'Osu'), 'ICGC, Osu');
    assert.equal(branchLabel('pentecost', 'church_of_pentecost', 'Adum'), 'Church of Pentecost, Adum');
    assert.equal(branchLabel('ICGC Christ Temple', 'icgc', 'Osu'), null);
    assert.equal(branchLabel('ICGC', 'icgc', null), null);
    assert.equal(branchLabel('Grace Chapel', undefined, 'Osu'), null);
  });
});

describe('searching for a church body', () => {
  test('denomination alone', () => {
    assert.deepEqual(denominationSearch('icgc'), { denominations: ['icgc'], rest: '' });
    assert.deepEqual(denominationSearch('Central Gospel'), { denominations: ['icgc'], rest: '' });
    assert.deepEqual(denominationSearch('pentecost'), { denominations: ['church_of_pentecost'], rest: '' });
  });
  test('denomination and place', () => {
    assert.deepEqual(denominationSearch('icgc osu'), { denominations: ['icgc'], rest: 'osu' });
    assert.deepEqual(denominationSearch('methodist church adum'), {
      denominations: ['methodist'],
      rest: 'adum',
    });
    assert.deepEqual(denominationSearch('Church of Pentecost Kasoa'), {
      denominations: ['church_of_pentecost'],
      rest: 'kasoa',
    });
  });
  test('a word inside another word does not count', () => {
    assert.equal(denominationSearch('pentecostal revival'), null);
    assert.equal(denominationSearch('copenhagen'), null);
    assert.equal(denominationSearch('grace chapel'), null);
  });
});

describe('Church of Pentecost names', () => {
  const cop = [
    'COP Millenium City Assembly',
    'Bomso Worship Center, COP',
    'Kweiman Pentecost',
    'Pentecost Church, Labone branch',
    'Pentecost International Worship Center - Sakumono(PIWC)',
    'Church of the Pentecost - Kukurantumi District',
    'The curch of Pentecost Peniel Assembly',
    'Church Pentecost',
  ];
  for (const name of cop) test(name, () => assert.equal(denominationFromName(name), 'church_of_pentecost'));
  const other = [
    'Pentecost Apostolic Mission Church',
    'E.A Pentecost Church',
    'Pentecostal Revival Church',
    'Copenhagen House',
  ];
  for (const name of other)
    test(`not: ${name}`, () => assert.notEqual(denominationFromName(name), 'church_of_pentecost'));
});
