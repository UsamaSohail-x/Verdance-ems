import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alertChanges, breached } from '../src/alerts/evaluate.js';

const rule = { _id: 'rule', metric: 'aqi', operator: 'gt', threshold: 60, enabled: true,
  sensorId: 'sensor', severity: 'warning' };
const incident = { ...rule, _id: 'event', ruleId: 'rule' };
const sample = value => ({ sensorId: 'sensor', stationId: 'VD-AQ-101', group: 'air', values: { aqi: value } });
const time = new Date();

test('above and below are strict and reject missing values and disabled rules', () => {
  assert.equal(breached(rule, 61), true);
  assert.equal(breached(rule, 60), false);
  assert.equal(breached({ ...rule, operator: 'lt' }, 59), true);
  assert.equal(breached({ ...rule, operator: 'lt' }, 60), false);
  assert.equal(breached({ ...rule, enabled: false }, 61), false);
  assert.equal(breached(rule, NaN), false);
});

test('a breach opens once and acknowledgement does not rearm it', () => {
  const first = alertChanges([rule], [], [sample(61)], time);
  assert.equal(first.opened[0].value, 61);
  const held = alertChanges([rule], [{ ...incident, acknowledgedAt: time }], [sample(65)], time);
  assert.deepEqual(held, { opened: [], closed: [] });
});

test('absent or unrelated readings do not close open alerts', () => {
  for (const rows of [[], [{ ...sample(30), sensorId: 'other' }], [{ ...sample(1), values: {} }]]) {
    assert.deepEqual(alertChanges([rule], [incident], rows, time), { opened: [], closed: [] });
  }
});

test('recovery closes the incident and a later breach opens another', () => {
  assert.equal(alertChanges([rule], [incident], [sample(60)], time).closed[0].reason, 'recovered');
  assert.equal(alertChanges([rule], [], [sample(61)], time).opened.length, 1);
});

test('rule changes retire the previous condition without claiming recovery', () => {
  assert.equal(alertChanges([], [incident], [], time).closed[0].reason, 'rule-inactive');
  const revised = alertChanges([{ ...rule, threshold: 50 }], [incident], [sample(55)], time);
  assert.equal(revised.closed[0].reason, 'rule-changed');
  assert.equal(revised.opened[0].threshold, 50);
});
