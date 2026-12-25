import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeWorkspace } from './osm-workspaces';

test('reads a plain coworking office as a coworking space', () => {
  const place = describeWorkspace({ office: 'coworking', name: 'Regus Accra', internet_access: 'wlan' });

  assert.equal(place?.category, 'business.coworking');
  assert.equal(place?.attributes.internet_access, 'wlan');
});

test('reads a coworking office as a hub when the name says so', () => {
  assert.equal(describeWorkspace({ office: 'coworking', name: 'Impact Hub Accra' })?.category, 'business.hub');
  assert.equal(describeWorkspace({ amenity: 'coworking_space', name: 'Kumasi Hive' })?.category, 'business.hub');
});

test('a hackerspace or makerspace is a hub regardless of name', () => {
  assert.equal(describeWorkspace({ leisure: 'hackerspace', name: 'Soronko' })?.category, 'business.hub');
  assert.equal(describeWorkspace({ amenity: 'makerspace', name: 'DEXT Fabrication' })?.category, 'business.hub');
});

test('conference and event venues are event spaces', () => {
  assert.equal(
    describeWorkspace({
      amenity: 'conference_centre',
      name: 'Accra International Conference Centre',
      capacity: '1600',
    })?.category,
    'business.event_space',
  );
  assert.equal(describeWorkspace({ amenity: 'events_venue', name: 'The Pavilion' })?.category, 'business.event_space');
});

test('drops an unnamed, single-letter or unrelated place', () => {
  assert.equal(describeWorkspace({ office: 'coworking' }), null);
  assert.equal(describeWorkspace({ amenity: 'events_venue', name: 'l' }), null);
  assert.equal(describeWorkspace({ amenity: 'restaurant', name: 'Somewhere' }), null);
});
