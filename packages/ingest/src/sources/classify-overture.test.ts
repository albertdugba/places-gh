import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classifyOverture } from './classify-overture';

test('recognises coworking brands and names under generic business paths', () => {
  assert.equal(classifyOverture('services_and_business > rental_service', 'Regus - Accra, Movenpick'), 'business.coworking');
  assert.equal(classifyOverture('food_and_drink > casual_eatery > cafe', '8 Volta Work Spaces'), 'business.coworking');
  assert.equal(classifyOverture('services_and_business > professional_service', 'FAB Workspaces'), 'business.coworking');
  assert.equal(classifyOverture('services_and_business > professional_service', 'Outpost Coworking GH'), 'business.coworking');
});

test('ignores Overture coworking_space and event_venue paths, which are noisy in Ghana', () => {
  assert.equal(classifyOverture('services_and_business > professional_service > coworking_space', 'Kel-Efe Group'), null);
  assert.equal(classifyOverture('arts_and_entertainment > event_venue > auditorium', 'Great Hall KNUST'), null);
});

test('leaves ordinary businesses and event services alone', () => {
  assert.equal(classifyOverture('services_and_business > real_estate_service', 'Prime Properties Ghana'), null);
  assert.equal(classifyOverture('services_and_business > event_or_party_service > party_and_event_planning', 'Kukun'), null);
});
