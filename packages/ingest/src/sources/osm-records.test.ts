import assert from 'node:assert/strict';
import { test } from 'vitest';
import { commonAttributes } from './osm-records';

test('splits ;-joined phone and email into arrays', () => {
  const attrs = commonAttributes({ phone: '+233 30 276 7404;+233 30 277 8227', email: 'a@x.com; b@x.com' });

  assert.deepEqual(attrs.phone, ['+233 30 276 7404', '+233 30 277 8227']);
  assert.deepEqual(attrs.email, ['a@x.com', 'b@x.com']);
});

test('reads contact:-prefixed tags and keeps a single website', () => {
  const attrs = commonAttributes({ 'contact:phone': '+233302664910', 'contact:website': 'https://x.gh;https://old.x.gh' });

  assert.deepEqual(attrs.phone, ['+233302664910']);
  assert.equal(attrs.website, 'https://x.gh');
});

test('passes opening_hours and wheelchair through', () => {
  const attrs = commonAttributes({ opening_hours: 'Mo-Fr 08:00-17:00', wheelchair: 'yes' });

  assert.equal(attrs.opening_hours, 'Mo-Fr 08:00-17:00');
  assert.equal(attrs.wheelchair, 'yes');
});

test('keeps a house number only with its street', () => {
  assert.deepEqual(commonAttributes({ 'addr:street': 'Oxford Street', 'addr:housenumber': '14' }), {
    street: 'Oxford Street',
    house_number: '14',
  });
  assert.deepEqual(commonAttributes({ 'addr:housenumber': '14' }), {});
});

test('returns nothing when there are no contact tags', () => {
  assert.deepEqual(commonAttributes({ amenity: 'bank', name: 'GCB Bank' }), {});
});
