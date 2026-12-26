import assert from 'node:assert/strict';
import { describe, test } from 'vitest';
import { type Candidate, combinedConfidence, decideMatch, distinctiveWords, normalizeName } from './match';

const candidate = (over: Partial<Candidate>): Candidate => ({
  placeId: 'gh_pl_test',
  name: 'Korle Bu Teaching Hospital',
  altNames: [],
  category: 'health.hospital',
  distance: 50,
  similarity: 0.5,
  ...over,
});

describe('normalizeName', () => {
  test('ignores case, punctuation and common abbreviations', () => {
    assert.equal(normalizeName('Korle-Bu Teaching Hospital'), 'korle bu teaching hospital');
    assert.equal(normalizeName("St. Mary's Sch."), 'saint mary s school');
    assert.equal(normalizeName('Prempeh S.H.S'), 'prempeh shs');
  });
  test('distinctive words drop what kind of place it is', () => {
    assert.deepEqual(distinctiveWords('Korle Bu Teaching Hospital'), ['korle', 'bu', 'teaching']);
    assert.deepEqual(distinctiveWords('Ecobank ATM'), ['ecobank']);
    assert.deepEqual(distinctiveWords('Methodist Church'), ['methodist']);
    assert.deepEqual(distinctiveWords('ATM'), []);
  });
});

describe('decideMatch', () => {
  test('same place, different spelling', () => {
    const c = candidate({});
    assert.equal(decideMatch({ name: 'Korle-Bu Teaching Hospital', category: 'health.hospital' }, [c]), c);
  });

  test('shorter name inside the longer one', () => {
    const c = candidate({ name: 'Korle Bu', category: 'health.clinic' });
    assert.equal(decideMatch({ name: 'Korle Bu Teaching Hospital', category: 'health.hospital' }, [c]), c);
  });

  test('misspelling caught by overall similarity', () => {
    const c = candidate({ name: 'Prempeh College', category: 'education.school.shs', similarity: 0.72 });
    assert.equal(decideMatch({ name: 'Prempe College', category: 'education.school.shs' }, [c]), c);
  });

  test('a basic school named after the senior high next door stays separate', () => {
    const c = candidate({ name: 'Keta Senior High School', altNames: ['Ketasco'], category: 'education.school.shs' });
    assert.equal(decideMatch({ name: 'Ketasco Basic School', category: 'education.school.basic' }, [c]), null);
  });

  test('matches an alternative name', () => {
    const c = candidate({ name: 'KATH', altNames: ['Komfo Anokye Teaching Hospital'] });
    assert.equal(decideMatch({ name: 'Komfo Anokye Teaching Hospital', category: 'health.hospital' }, [c]), c);
  });

  test('two churches sharing one word stay apart', () => {
    const c = candidate({
      name: 'Ebenezer Presbyterian Church',
      category: 'religion.church',
      similarity: 0.55,
    });
    assert.equal(decideMatch({ name: 'Ebenezer Methodist Church', category: 'religion.church' }, [c]), null);
  });

  test('a hospital and its pharmacy stay apart', () => {
    const c = candidate({ name: 'Korle Bu Teaching Hospital Pharmacy', category: 'health.pharmacy' });
    assert.equal(decideMatch({ name: 'Korle Bu Teaching Hospital', category: 'health.hospital' }, [c]), null);
  });

  test('an ATM and its bank branch stay apart', () => {
    const c = candidate({ name: 'Ecobank', category: 'finance.bank', distance: 10 });
    assert.equal(decideMatch({ name: 'Ecobank ATM', category: 'finance.atm' }, [c]), null);
  });

  test('different banks’ ATMs in one mall stay apart', () => {
    const c = candidate({ name: 'GCB ATM', category: 'finance.atm', distance: 8, similarity: 0.4 });
    assert.equal(decideMatch({ name: 'Absa ATM', category: 'finance.atm' }, [c]), null);
  });

  test('same bank’s ATM, too far apart', () => {
    const c = candidate({ name: 'Ecobank ATM', category: 'finance.atm', distance: 120, similarity: 1 });
    assert.equal(decideMatch({ name: 'Ecobank ATM', category: 'finance.atm' }, [c]), null);
  });

  test('generic names only match when practically on top of each other', () => {
    const near = candidate({ name: 'ATM', category: 'finance.atm', distance: 12, similarity: 1 });
    const far = candidate({ name: 'ATM', category: 'finance.atm', distance: 35, similarity: 1 });
    assert.equal(decideMatch({ name: 'ATM', category: 'finance.atm' }, [near]), near);
    assert.equal(decideMatch({ name: 'ATM', category: 'finance.atm' }, [far]), null);
  });

  test('campuses allow more distance than shops', () => {
    const c = candidate({ name: 'University of Ghana', category: 'education.university', distance: 280 });
    assert.equal(decideMatch({ name: 'University of Ghana, Legon', category: 'education.university' }, [c]), c);
  });

  test('basic school and JHS on one compound match across levels', () => {
    const c = candidate({ name: 'Achimota Basic School', category: 'education.school.basic' });
    assert.equal(decideMatch({ name: 'Achimota JHS', category: 'education.school.jhs' }, [c]), c);
  });

  test('picks the closer of two good candidates', () => {
    const far = candidate({ placeId: 'far', distance: 250, similarity: 0.9 });
    const near = candidate({ placeId: 'near', distance: 20, similarity: 0.9 });
    assert.equal(decideMatch({ name: 'Korle Bu Teaching Hospital', category: 'health.hospital' }, [far, near]), near);
  });
});

describe('combinedConfidence', () => {
  test('agreeing sources raise confidence, capped below certainty', () => {
    assert.equal(combinedConfidence(0.6, 0.6), 0.84);
    assert.equal(combinedConfidence(0.9, 0.9), 0.95);
  });
});

describe('church branches', () => {
  const church = (over: Partial<Candidate>) => candidate({ category: 'religion.church', similarity: 0.3, distance: 15, ...over });
  const rec = (name: string, denomination: string | null) => ({
    name,
    category: 'religion.church',
    denomination,
  });

  test('abbreviations of a church body', () => {
    const c = church({
      name: 'International Central Gospel Church - His Light Sanctuary',
      denomination: 'icgc',
    });
    assert.equal(decideMatch(rec('Icgc His Light Sanctuary', 'icgc'), [c]), c);
    const a = church({ name: 'Action Chapel International', denomination: 'action_chapel' });
    assert.equal(decideMatch(rec('Action Chapel Int.', 'action_chapel'), [a]), a);
  });
  test('a pin named only after the body is the named branch beside it', () => {
    const c = church({ name: 'Methodist Church of Ghana', denomination: 'methodist', distance: 26 });
    assert.equal(decideMatch(rec('Freeman Methodist Church Bukom', 'methodist'), [c]), c);
  });
  test('but not far away, and not another body', () => {
    const far = church({ name: 'Methodist Church of Ghana', denomination: 'methodist', distance: 90 });
    assert.equal(decideMatch(rec('Freeman Methodist Church Bukom', 'methodist'), [far]), null);
    const presby = church({
      name: 'Ebenezer Presbyterian Church',
      denomination: 'presbyterian',
      similarity: 0.8,
    });
    assert.equal(decideMatch(rec('Ebenezer Methodist Church', 'methodist'), [presby]), null);
  });
  test('two named branches of one body stay apart', () => {
    const c = church({ name: 'ICGC Christ Temple', denomination: 'icgc', distance: 20 });
    assert.equal(decideMatch(rec('ICGC Calvary Temple', 'icgc'), [c]), null);
  });
});
