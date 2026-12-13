import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { sessions } from '../src/auth/session.js';
import { viewer } from '../src/auth/users.js';
import { createApp } from '../src/app.js';
import { stations } from '../src/stations/seed-data.js';
import { createSimulator, intervalMs, sampleNetwork, validValues } from '../src/simulation/simulator.js';

const sites = stations.map(site => ({
  ...site,
  sensors: site.groups.map(group => ({
    stationId: site.id, id: site.id + '-' + group, group, enabled: true, createdAt: '2025-01-01',
  })),
}));
const now = Date.parse('2026-06-20T10:00:00Z');
const period = 30000;

test('only active stations and enabled, installed sensors report', () => {
  const { readings, rejected } = sampleNetwork(sites, now, period);
  assert.equal(readings.length, 18);
  assert.equal(rejected, 0);
  assert.equal(new Set(readings.map(row => row.stationId)).size, 9);
  assert.equal(new Set(readings.map(row => row.group)).size, 4);
  const copy = structuredClone(sites[0]);
  copy.sensors[0].enabled = false;
  copy.sensors[1].createdAt = '2027-01-01';
  assert.equal(sampleNetwork([copy], now, period).readings.length, 1);
  copy.installed = '2028-01-01';
  assert.equal(sampleNetwork([copy], now, period).readings.length, 0);
});

test('sampling is reproducible per slot and independent of sensor order', () => {
  const first = sampleNetwork(sites, now, period);
  assert.deepEqual(sampleNetwork(sites, now + 1000, period).readings, first.readings);
  assert.notDeepEqual(sampleNetwork(sites, now + period, period).readings, first.readings);
  const station = structuredClone(sites[0]);
  station.sensors.reverse();
  assert.deepEqual(sampleNetwork([station], now, period).readings.reverse(), first.readings.slice(0, 3));
});

test('reject incorrect fields, non-finite values, unsupported groups and invalid configuration', () => {
  assert.equal(validValues('climate', { temp: 18, humidity: 101 }), false);
  assert.equal(validValues('climate', { temp: NaN, humidity: 50 }), false);
  assert.equal(validValues('noise', { noise: 50 }), false);
  assert.equal(validValues('noise', { noise: 50, noisePeak: 60, ph: 7 }), false);
  assert.equal(validValues('unknown', {}), false);
  assert.equal(intervalMs({}), period);
  assert.equal(intervalMs({ SIMULATION_INTERVAL_SECONDS: '10' }), 10000);
  for (const value of ['0', '1.5', '3601', 'abc']) assert.throws(() => intervalMs({ SIMULATION_INTERVAL_SECONDS: value }));
  const copy = structuredClone(sites[0]);
  copy.profile.pm25 = NaN;
  const batch = sampleNetwork([copy], now, period);
  assert.equal(batch.rejected, 1);
  assert.equal(batch.readings.length, 2);
});

test('one capture at a time, stale expiry, failure recovery and shutdown', async () => {
  let clock = now;
  let count = 0;
  const simulator = createSimulator({
    loadStations: async () => {
      count++;
      if (count === 2) throw new Error('temporary failure');
      return sites;
    },
    now: () => clock, interval: period, warn: () => {},
  });
  simulator.start();
  simulator.start();
  await Promise.all([simulator.tick(), simulator.tick()]);
  assert.equal(count, 1);
  assert.equal(simulator.latest().readings.length, 18);
  clock += 2 * period + 1;
  assert.equal(simulator.latest(), null);
  await simulator.tick();
  assert.equal(simulator.latest(), null);
  await simulator.tick();
  assert.equal(simulator.latest().sampledAt, new Date(clock).toISOString());
  await simulator.stop();
  assert.equal(simulator.latest(), null);
});

test('two signed-in HTTP clients share one batch, with 401 and 503 handling', async () => {
  const users = { byId: async id => ({ _id: id, role: viewer, authVersion: 0 }) };
  const secret = randomBytes(32).toString('hex');
  const simulator = createSimulator({ loadStations: async () => sites, interval: period, now: () => now });
  const app = createApp({ auth: { users, secret, cost: 4 }, simulator });
  const endpoint = '/api/readings/latest';
  const read = async () => {
    const account = await users.byId(randomBytes(12).toString('hex'));
    return request(app).get(endpoint).auth(sessions(users, secret).issue(account).token, { type: 'bearer' });
  };
  await request(app).get(endpoint).expect(401);
  assert.equal((await read()).status, 503);
  await simulator.tick();
  const [a, b] = await Promise.all([read(), read()]);
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  assert.deepEqual(a.body, b.body);
  assert.equal(a.body.simulated, true);
  assert.equal(a.body.readings.length, 18);
});
