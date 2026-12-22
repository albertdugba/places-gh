import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { samePlace } from './pharmacy/address';
import { decide } from './pharmacy/decide';
import { coreName, legalName, sameName } from './pharmacy/names';

const ours = {
  id: 'x',
  name: 'Kendicks Pharmacy',
  region: 'Western',
  district: 'Sekondi-Takoradi Metropolitan District',
  locality: 'Takoradi',
  neighbourhood: null,
};
const licence = (location: string, name = 'KENDICKS PHARMACY LTD') => ({
  name,
  license_number: 'PC/WR/R/00033',
  location,
});

describe('names', () => {
  test('drops legal suffixes and punctuation', () => {
    assert.equal(legalName('Kendicks Pharmacy Ltd.'), 'KENDICKS PHARMACY');
    assert.equal(coreName("St. Martin's Chemists"), 'ST MARTINS');
  });
  test('same business, written differently', () => {
    assert.ok(sameName('Kendicks Pharmacy', 'KENDICKS PHARMACY LTD'));
    assert.ok(sameName('Dixxons Pharmacy', 'DIXXONS PHARMACY LIMITED'));
    assert.ok(sameName('Atlantic Chemists', 'ATLANTIC CHEMISTS LTD.'));
  });
  test('different businesses that share a word do not match', () => {
    assert.ok(!sameName('Kendicks Pharmacy', 'KENDRICK PHARMACY'));
    assert.ok(!sameName('Grace Pharmacy', 'AMAZING GRACE PHARMACY'));
    assert.ok(!sameName('Pharmacy', 'ANY PHARMACY')); // nothing distinctive left
  });
});

describe('places', () => {
  test('address names our town', () => {
    assert.equal(
      samePlace(
        ours,
        licence('H/NO. 22/8, JOHN SARBAR ROAD, MARKET CIRCLE, ANAJI, SEKONDI-TAKORADI, Western'),
      ),
      'district',
    ); // Takoradi is a city, so only the district counts
    assert.equal(
      samePlace(
        { ...ours, locality: 'Anaji' },
        licence('SSNIT FLATS, ANAJI, TAKORADI, SEKONDI-TAKORADI, Western'),
      ),
      'street',
    );
  });
  test('a whole city is not a town match', () => {
    const achimota = {
      ...ours,
      region: 'Greater Accra',
      district: 'Okaikwei North Municipal District',
      locality: 'Accra',
    };
    assert.equal(
      samePlace(achimota, licence('H/NO. 28, SAMORA MACHEL ROAD, ASYLUM DOWN, ACCRA, AMA, Greater Accra')),
      'region-only',
    );
  });
  test('district only, including council abbreviations', () => {
    assert.equal(
      samePlace(ours, licence('H/NO. 22/8, JOHN SARBAR ROAD, TAKORADI, STMA, Western')),
      'district',
    );
    const adenta = {
      ...ours,
      region: 'Greater Accra',
      district: 'Adenta Municipal District',
      locality: 'Nyamekrom',
    };
    assert.equal(
      samePlace(adenta, licence('UNN. HSE, P & T MAIN GATE STR, PANTANG, ADENTAN, Greater Accra')),
      'district',
    );
  });
  test('Western is not Western North', () => {
    assert.equal(samePlace(ours, licence('MAIN ST, TAKORADI, SEFWI WIAWSO, Western North')), 'no');
  });
  test('a town name inside another word does not count', () => {
    const osu = { ...ours, region: 'Greater Accra', locality: 'Osu', district: null };
    assert.equal(samePlace(osu, licence('OSUBONPANYIN ST, LABONE, AMA, Greater Accra')), 'region-only');
  });
});

describe('deciding', () => {
  const madina = {
    ...ours,
    name: 'Aide Pharmacy',
    region: 'Greater Accra',
    district: 'La-Nkwantanang-Madina Municipal District',
    locality: 'Madina',
  };
  const aideMadina = {
    name: 'AIDE CHEMIST LTD',
    license_number: 'A1',
    location: 'H/NO.M600/1, MADINA NEW ROAD, MADINA, LA NKWANTANANG-MADINA, Greater Accra',
  };
  const aideHaatso = {
    name: 'AIDE CHEMIST',
    license_number: 'A2',
    location: 'H/NO. A6247/83, ECOMOG, HAATSO, GA EAST, Greater Accra',
  };

  test('only the outlet in our town is attached, not the chain', () => {
    const d = decide({ ...madina, name: 'Aide Chemist' }, [aideMadina, aideHaatso]);
    assert.equal(d.kind, 'matched');
    assert.deepEqual(d.kind === 'matched' && d.licences.map((l) => l.license_number), ['A1']);
  });
  test('district alone is not enough when the chain has two outlets there', () => {
    const oyarifa = {
      ...madina,
      name: 'Aide Chemist',
      district: 'Ga East Municipal District',
      locality: 'Oyarifa',
    };
    const d = decide(oyarifa, [
      aideMadina,
      aideHaatso,
      { ...aideHaatso, license_number: 'A3', location: 'ADENTA RD, AFIAA, GA EAST, Greater Accra' },
    ]);
    assert.equal(d.kind, 'ambiguous');
  });
  test('two licences at one address are one outlet', () => {
    const d = decide(ours, [
      licence('H/NO. 22/8, JOHN SARBAR ROAD, MARKET CIRCLE, TAKORADI, STMA, Western'),
      { ...licence('H/NO. 22/8, JOHN SARBAR ROAD, TAKORADI, STMA, Western'), license_number: 'B' },
    ]);
    assert.equal(d.kind, 'matched');
  });
  test('a misspelt second outlet in the same district still makes it ambiguous', () => {
    const teshie = {
      ...ours,
      name: 'Acts Pharmacy',
      region: 'Greater Accra',
      district: 'Ledzokuku Municipal District',
      locality: 'Teshie',
    };
    const d = decide(teshie, [
      {
        name: 'ACTS PHARMACY LTD',
        license_number: 'C1',
        location: 'H/NO. H11/12, COFFEE STREET, DAR ES-SALEM, TESHIE, LEDZOKUKU-KROWOR, Greater Accra',
      },
      {
        name: 'ACTS PHARMACY LTD',
        license_number: 'C2',
        location: 'H/NO. 0034/2, COFFEE STREET, FERTILIZER, TESSIE, LEDZOKUKU-KROWOR, Greater Accra',
      },
    ]);
    assert.equal(d.kind, 'ambiguous');
  });
  test('two outlets in our town: ambiguous, never a guess', () => {
    const teshie = {
      ...ours,
      name: 'Acts Pharmacy',
      region: 'Greater Accra',
      district: 'Ledzokuku Municipal District',
      locality: 'Teshie',
    };
    const d = decide(teshie, [
      {
        name: 'ACTS PHARMACY LTD',
        license_number: 'C1',
        location: 'H/NO. H11/12, COFFEE STREET, DAR ES-SALEM, TESHIE, LEDZOKUKU-KROWOR, Greater Accra',
      },
      {
        name: 'ACTS PHARMACY LTD',
        license_number: 'C2',
        location: 'H/NO. 0034/2, COFFEE STREET, TESHIE NUNGUA, TESHIE, LEDZOKUKU-KROWOR, Greater Accra',
      },
    ]);
    assert.equal(d.kind, 'ambiguous');
  });
});
