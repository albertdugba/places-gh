import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  categoryOf,
  type Facility,
  kmFromTown,
  placeholderPoints,
  setAside,
  townName,
} from './moh-health-facilities';

const facility = (town: string, lat: string, lng: string, type = 'Clinic'): Facility => ({
  row: {
    Region: 'Ashanti',
    District: 'Kumasi Metro',
    FacilityName: `${town} ${type}`,
    Type: type,
    Town: town,
    Ownership: 'Private',
    Latitude: lat,
    Longitude: lng,
  },
  name: `${town} ${type}`,
  town: townName(town),
  location: { lat: Number(lat), lng: Number(lng) },
});

describe('categoryOf', () => {
  test('any kind of hospital is a hospital', () => {
    assert.equal(categoryOf('District Hospital', 'Bekwai Government Hospital'), 'health.hospital');
    assert.equal(categoryOf('Psychiatric Hospital', 'Pantang Hospital'), 'health.hospital');
  });

  test('list types map to categories, whatever their case', () => {
    assert.equal(categoryOf('CHPS', 'Abia CHPS'), 'health.chps');
    assert.equal(categoryOf('Maternity Home', 'Grace Maternity Home'), 'health.maternity');
    assert.equal(categoryOf('clinic', 'Adom Clinic'), 'health.clinic');
    assert.equal(categoryOf('Health Centre', 'Abaasa Health Centre'), 'health.clinic');
  });

  test('a clinic can be a more specific kind by name', () => {
    assert.equal(categoryOf('Clinic', 'Charisma Dental Clinic'), 'health.dentist');
    assert.equal(categoryOf('Clinic', 'Bethel Eye Clinic'), 'health.eye_clinic');
  });

  test('a clinic is not turned into a pharmacy or hospital by its name', () => {
    assert.equal(categoryOf('Clinic', 'Hospital Road Clinic Pharmacy'), 'health.clinic');
  });

  test('offices and schools are left out', () => {
    assert.equal(categoryOf('District Health Directorate', 'Bekwai DHD'), null);
    assert.equal(categoryOf('Training Institution', 'Kumasi Nursing Training College'), null);
    assert.equal(categoryOf('Others', 'Something'), null);
  });
});

describe('placeholderPoints', () => {
  test('a point shared by facilities in different towns is a placeholder', () => {
    const points = placeholderPoints([
      facility('Ahodwo', '6.415', '-1.375'),
      facility('Adiebeba', '6.415', '-1.375'),
      facility('Tafo', '6.73', '-1.6'),
    ]);

    assert.deepEqual([...points], ['6.415,-1.375']);
  });

  test('two facilities in one town may share a point', () => {
    const points = placeholderPoints([
      facility('Agbozume', '5.9', '1.0'),
      facility('Agbozume', '5.9', '1.0'),
    ]);

    assert.equal(points.size, 0);
  });
});

describe('townName and kmFromTown', () => {
  test('notes in brackets are not part of the town', () => {
    assert.equal(townName('Madina (Old Road)'), 'madina');
    assert.equal(townName('  Osu  (Oxford Street) '), 'osu');
  });

  test('the nearest town of that name counts', () => {
    const towns = [
      { name: 'Akropong', location: { lat: 5.97, lng: -0.09 } },
      { name: 'Akropong', location: { lat: 6.0, lng: -2.0 } },
    ];

    assert.ok(kmFromTown({ lat: 5.98, lng: -0.09 }, towns)! < 2);
  });

  test('an unknown town gives no distance', () => {
    assert.equal(kmFromTown({ lat: 5.98, lng: -0.09 }, undefined), null);
  });
});

describe('setAside', () => {
  test('a facility listed twice at one point is kept once', () => {
    const first = facility('Swan', '5.6', '-0.2');
    const second = facility('Swan', '5.6', '-0.2');
    const reasons = setAside([first, second]);

    assert.equal(reasons.get(first), undefined);
    assert.equal(reasons.get(second), 'listed twice');
  });

  test('an RCH unit beside a hospital is part of it', () => {
    const hospital = facility('Abura Dunkwa', '5.3', '-1.1', 'Hospital');
    const unit = facility('Abura Dunkwa', '5.3', '-1.1', 'RCH');

    assert.equal(setAside([hospital, unit]).get(unit), 'RCH unit inside another facility');
  });

  test('an RCH on its own is kept', () => {
    const unit = facility('Otumi', '6.22', '-0.91', 'RCH');
    const clinic = facility('Asamankese', '5.86', '-0.66');

    assert.equal(setAside([unit, clinic]).size, 0);
  });
});
