import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agencyOf } from './public-services';

const CASES: [string, string | null][] = [
  ['Electoral Commission', 'ec'],
  ['Electral Commission', 'ec'],
  ['Electoral Commision', 'ec'],
  ['EC District Office', 'ec'],
  ['Birth and Death Registry', 'births_deaths'],
  ['Births & Deaths Registry', 'births_deaths'],
  ['Municipal Birth and Dirth Registory', 'births_deaths'],
  ['Driver & Vehicle Licensing Authority', 'dvla'],
  ['Driving Vehicle License Authority', 'dvla'],
  ['Ghana Reveneu Authority', 'gra'],
  ['Commission on Human Rights and Administrative Justice', 'chraj'],
  ['National Commission for Civic Education', 'ncce'],
  ['Registrar General Department', 'registrar_general'],
  ['Forestory commission', 'forestry'],
  ['Environmetal Protection Authority', 'epa'],
  ['Food and Drugs Authority FDA', 'fda'],
  ['Ghana Education Service, Tease', 'ges'],
  ['Ghana Health Service, Jirapa', 'ghs'],
  ['National Service Scheme, Accra Metro Office', 'nss'],
  ['Ghana Statistical Service', 'statistics'],
  // Not agency offices.
  ['Energy Commission', null],
  ['Rwanda High Commission', null],
  ['National Health Insurance Scheme', 'nhia'],
];

for (const [name, agency] of CASES) {
  test(`${name} → ${agency ?? 'none'}`, () => assert.equal(agencyOf(name), agency));
}
