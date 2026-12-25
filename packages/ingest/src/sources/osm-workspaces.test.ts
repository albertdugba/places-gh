import assert from 'node:assert/strict';
import { describe, test } from 'vitest';
import type { Tags } from './osm-records';
import { describeWorkspace } from './osm-workspaces';

const classified: [Tags, string][] = [
  [{ office: 'coworking', name: 'Regus Accra' }, 'business.coworking'],
  [{ office: 'coworking', name: 'Impact Hub Accra' }, 'business.hub'],
  [{ amenity: 'coworking_space', name: 'Kumasi Hive' }, 'business.hub'],
  [{ leisure: 'hackerspace', name: 'Soronko' }, 'business.hub'],
  [{ amenity: 'makerspace', name: 'DEXT Fabrication' }, 'business.hub'],
  [{ amenity: 'conference_centre', name: 'Accra International Conference Centre' }, 'business.event_space'],
  [{ amenity: 'events_venue', name: 'The Pavilion' }, 'business.event_space'],
  [{ office: 'company', name: 'Ghana Innovation Hub' }, 'business.hub'],
  [{ building: 'shed', name: 'Agbogbloshie Makerspace Platform' }, 'business.hub'],
];

const rejected: Tags[] = [
  { office: 'coworking' },
  { amenity: 'events_venue', name: 'l' },
  { amenity: 'restaurant', name: 'Somewhere' },
  { office: 'company', name: 'Trendy Innovations' },
  { office: 'ngo', name: 'USAID Innovation Hub' },
  { amenity: 'college', name: 'SEED Innovation Hub College' },
];

describe('describeWorkspace', () => {
  test.each(classified)('classifies %o as %s', (tags, category) => {
    assert.equal(describeWorkspace(tags)?.category, category);
  });

  test.each(rejected)('rejects %o', (tags) => {
    assert.equal(describeWorkspace(tags), null);
  });
});
