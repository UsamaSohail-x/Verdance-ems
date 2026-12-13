import { test } from 'node:test';
import assert from 'node:assert/strict';
import { historyQuery } from '../src/readings/history.js';
import { createSimulator } from '../src/simulation/simulator.js';

const input = { sensorId: 'a'.repeat(24), metric: 'temp', from: '2026-01-01', to: '2026-03-31' };

test('limit history to 90 daily or seven hourly UTC dates', () => {
  assert.equal(historyQuery.parse(input).bucket, 'day');
  assert.equal(historyQuery.safeParse({ ...input, to: '2026-04-01' }).success, false);
  assert.equal(historyQuery.safeParse({ ...input, bucket: 'hour', to: '2026-01-07' }).success, true);
  assert.equal(historyQuery.safeParse({ ...input, bucket: 'hour', to: '2026-01-08' }).success, false);
});

test('reject malformed dates, reversed intervals, unknown metrics and extra query fields', () => {
  for (const change of [{ from: '2026-02-30' }, { from: '2026-04-01' }, { metric: '$bad' },
    { sensorId: { $ne: null } }, { bucket: 'second' }, { limit: 10000 }]) {
    assert.equal(historyQuery.safeParse({ ...input, ...change }).success, false);
  }
});

test('expose a sample only after persistence and suppress it on failure', async () => {
  let succeed = false;
  const simulator = createSimulator({
    interval: 30000, loadStations: async () => [], warn: () => {},
    persist: async batch => {
      if (!succeed) throw new Error('Simulated write failure');
      return batch;
    },
  });
  await simulator.tick();
  assert.equal(simulator.latest(), null);
  succeed = true;
  await simulator.tick();
  assert.equal(simulator.latest().simulated, true);
  succeed = false;
  await simulator.tick();
  assert.equal(simulator.latest(), null);
});
