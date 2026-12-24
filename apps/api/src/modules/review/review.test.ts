import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PendingReport, PendingSuggestion } from '@placesgh/db';
import { isMaintainer, parseCommand } from './commands';
import { quoteSafe, reportIssue, suggestionIssue } from './issues';

test('reads decisions from the first line only', () => {
  assert.deepEqual(parseCommand('/accept'), { action: 'accept', into: undefined });
  assert.deepEqual(parseCommand('  /accept into GH_PL_ABC123  \nmerging'), {
    action: 'accept',
    into: 'gh_pl_abc123',
  });
  assert.deepEqual(parseCommand('/reject Still open\nI went there'), {
    action: 'reject',
    reason: 'Still open',
  });
  assert.deepEqual(parseCommand('/reject'), { action: 'reject', reason: '' });
  assert.equal(parseCommand('Looks right, /accept'), null);
  assert.equal(parseCommand('/accepted'), null);
  assert.equal(parseCommand('/accept into somewhere'), null);
});

test('only people with write access decide', () => {
  assert.ok(isMaintainer('OWNER'));
  assert.ok(isMaintainer('COLLABORATOR'));
  assert.ok(!isMaintainer('CONTRIBUTOR'));
  assert.ok(!isMaintainer('NONE'));
});

test('text people typed pings no one', () => {
  assert.equal(quoteSafe('ask @kofi about #12 <img>'), 'ask @\u200bkofi about #\u200b12 &lt;img>');
});

const report: PendingReport = {
  id: 'gh_rp_1',
  issue: 'wrong_location',
  place_id: 'gh_pl_1',
  place_name: 'Ridge @Hospital',
  category: 'health.hospital',
  status: 'active',
  lat: 5.56,
  lng: -0.2,
  proposed_name: null,
  proposed_category: null,
  proposed_lat: 5.561,
  proposed_lng: -0.201,
  moved_m: 157,
  note: 'The pin is on the road',
  area: 'Accra',
  sources: 'osm node/1',
  others: 1,
  nearby: null,
};

test('a report becomes a labelled issue with the fix', () => {
  const draft = reportIssue(report);

  assert.equal(draft.title, 'Wrong location: Ridge @\u200bHospital');
  assert.deepEqual(draft.labels, ['community', 'report', 'wrong location']);
  assert.match(draft.body, /Move 157 m to 5\.561000, -0\.201000/);
  assert.match(draft.body, /> The pin is on the road/);
  assert.match(draft.body, /1 more pending report/);
});

test("a suggestion's issue never names the sender", () => {
  const suggestion: PendingSuggestion = {
    id: 'gh_sg_1',
    name: 'New Clinic',
    category: 'health.clinic',
    lat: 5.6,
    lng: -0.2,
    digital_address: 'GA-123-4567',
    basis: 'works_there',
    note: null,
    contributor_name: 'Ama Mensah',
    created_at: '2026-12-23',
    region: 'Greater Accra',
    district: 'Accra Metropolitan',
    near: null,
  };
  const draft = suggestionIssue(suggestion);

  assert.deepEqual(draft.labels, ['community', 'new place', 'health.clinic']);
  assert.match(draft.body, /someone who works there/);
  assert.doesNotMatch(draft.body, /Ama/);
});
