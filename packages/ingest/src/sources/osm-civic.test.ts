import assert from 'node:assert/strict';
import { describe, test } from 'vitest';
import { describeCivic } from './osm-civic';
import type { Tags } from './osm-records';

describe('describeCivic', () => {
  test('maps amenity to category and names from name, else operator, else a generic label', () => {
    const library = describeCivic({ amenity: 'library', name: 'Accra Central Library' });

    assert.equal(library?.category, 'civic.library');
    assert.equal(library?.name, 'Accra Central Library');
    assert.equal(describeCivic({ amenity: 'toilets', operator: 'AMA' })?.name, 'AMA');

    const unnamed = describeCivic({ amenity: 'toilets' });
    assert.equal(unnamed?.category, 'civic.toilet');
    assert.equal(unnamed?.name, 'Public toilet');
  });

  test('treats a toilet building as a public toilet', () => {
    const building = describeCivic({ building: 'toilets' });

    assert.equal(building?.category, 'civic.toilet');
    assert.equal(building?.name, 'Public toilet');
  });

  test.each<Tags>([
    { amenity: 'toilets', access: 'private' },
    { amenity: 'toilets', access: 'students' },
    { amenity: 'toilets', name: 'School Latrines', access: 'permissive' },
    { building: 'toilets', operator: 'Methodist Model School' },
  ])('holds back a toilet that is not open to the public: %o', (tags) => {
    assert.equal(describeCivic(tags), null);
  });

  test('keeps a school toilet mapped as open to everyone', () => {
    assert.equal(describeCivic({ amenity: 'toilets', name: 'JHS Latrines', access: 'yes' })?.category, 'civic.toilet');
  });

  test('ignores amenities it does not own', () => {
    assert.equal(describeCivic({ amenity: 'fuel', name: 'Goil' }), null);
    assert.equal(describeCivic({ building: 'yes', shop: 'kiosk' }), null);
  });
});
