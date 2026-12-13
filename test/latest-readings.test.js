import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attachReadings } from '../src/utils/attachReadings.js';

test('combine current sensor readings without altering the station records', () => {
  const sensors = ['air', 'noise'].map(group => ({ id: group, group, enabled: true }));
  const station = { id: 'VD-AQ-101', status: 'active', sensors };
  const batch = { sampledAt: '2026-10-01T12:00:00Z', readings: [
    { stationId: station.id, group: 'air', sensorId: 'air', values: { aqi: 42 } },
    { stationId: station.id, group: 'noise', sensorId: 'noise', values: { noise: 60 } },
  ] };
  const latest = () => attachReadings([station], batch)[0].latest;
  assert.deepEqual(latest(), { aqi: 42, noise: 60, ts: Date.parse(batch.sampledAt) });
  assert.equal(station.latest, undefined);
  sensors[0].enabled = false;
  assert.equal(latest().aqi, undefined);
  station.status = 'maintenance';
  assert.equal(latest(), undefined);
  station.status = 'active';
  sensors[1].id = 'replacement';
  assert.equal(latest(), undefined);
  assert.equal(attachReadings([station], null)[0].latest, undefined);
});
