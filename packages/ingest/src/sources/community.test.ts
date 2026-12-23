import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { findDuplicates, parseCommunityFile } from './community';

const place = (properties: Record<string, unknown>, coordinates = [-0.187, 5.6037]) => ({
  type: 'Feature',
  geometry: { type: 'Point', coordinates },
  properties,
});

const file = (...features: unknown[]) => JSON.stringify({ type: 'FeatureCollection', features });

describe('parseCommunityFile', () => {
  test('reads a place with its attributes and digital address', () => {
    const { records, problems } = parseCommunityFile(
      'accra',
      file(
        place({
          name: 'Osu Methodist Church',
          category: 'religion.church',
          denomination: 'methodist',
          digital_address: 'ga-123-4567',
        }),
      ),
    );

    assert.deepEqual(problems, []);
    assert.equal(records[0]?.sourceId, 'accra/osu-methodist-church');
    assert.equal(records[0]?.digitalAddress, 'GA-123-4567');
    assert.deepEqual(records[0]?.attributes, { denomination: 'methodist' });
  });

  test('rejects unknown categories, stray properties and points outside Ghana', () => {
    const { records, problems } = parseCommunityFile(
      'bad',
      file(
        place({ name: 'Somewhere', category: 'food.chop_bar' }),
        place({ name: 'Ridge Hospital', category: 'health.hospital', colour: 'blue' }),
        place(
          { name: 'Lomé Clinic', category: 'health.clinic' },
          [1.2255, 6.1375].map((n, i) => (i ? n : n + 1)),
        ),
        place({ category: 'health.clinic' }),
      ),
    );

    assert.equal(records.length, 0);
    assert.match(String(problems[0]?.message), /unknown category/);
    assert.match(String(problems[1]?.message), /has no colour/);
    assert.match(String(problems[2]?.message), /outside Ghana/);
    assert.match(String(problems[3]?.message), /name is required/);
  });

  test('explains a file that is not GeoJSON', () => {
    assert.match(String(parseCommunityFile('x', '{').problems[0]?.message), /not valid JSON/);
    assert.match(String(parseCommunityFile('x', '[]').problems[0]?.message), /FeatureCollection/);
  });
});

describe('findDuplicates', () => {
  test('flags the same kind of place in one spot, and repeated ids', () => {
    const { records } = parseCommunityFile(
      'kumasi',
      file(
        place({ name: 'Ecobank ATM', category: 'finance.atm' }, [-1.6244, 6.6885]),
        place({ name: 'Ecobank ATM', category: 'finance.atm' }, [-1.6, 6.7]),
        place({ name: 'Ecobank Adum ATM', category: 'finance.atm' }, [-1.62441, 6.68851]),
        place({ name: 'Adum Pharmacy', category: 'health.pharmacy' }, [-1.62442, 6.68852]),
      ),
    );

    const messages = findDuplicates(records)
      .map((problem) => problem.message)
      .sort();
    assert.equal(messages.length, 2, messages.join('\n'));
    assert.match(String(messages[0]), /different "id"/);
    assert.match(String(messages[1]), /looks like the same place as/);
  });
});
