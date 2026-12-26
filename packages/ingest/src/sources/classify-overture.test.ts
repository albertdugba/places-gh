import assert from 'node:assert/strict';
import { describe, test } from 'vitest';
import { classifyOverture } from './classify-overture';

const coworking: [string, string][] = [
  ['services_and_business > rental_service', 'Regus - Accra, Movenpick'],
  ['food_and_drink > casual_eatery > cafe', '8 Volta Work Spaces'],
  ['services_and_business > professional_service', 'FAB Workspaces'],
  ['services_and_business > professional_service', 'Outpost Coworking GH'],
];

const ignored: [string, string][] = [
  ['services_and_business > professional_service > coworking_space', 'Kel-Efe Group'],
  ['arts_and_entertainment > event_venue > auditorium', 'Great Hall KNUST'],
  ['services_and_business > real_estate_service', 'Prime Properties Ghana'],
  ['services_and_business > event_or_party_service > party_and_event_planning', 'Kukun'],
];

describe('classifyOverture business rules', () => {
  test.each(coworking)('reads %s named %s as coworking', (path, name) => {
    assert.equal(classifyOverture(path, name), 'business.coworking');
  });

  test.each(ignored)('does not treat %s named %s as a workspace', (path, name) => {
    assert.equal(classifyOverture(path, name), null);
  });
});
