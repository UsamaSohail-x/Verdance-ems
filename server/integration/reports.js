import { attachHistory, summarize } from '../../src/data/environmentalData.js';
import { makeExport } from '../../src/utils/reportData.js';
// Use a disposable local replica set only. No development credentials are read.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { sessions } from '../src/auth/session.js';
import { viewer } from '../src/auth/users.js';
import { Sensor } from '../src/sensors/model.js';
import { prepareReadings, persistBatch, ReadingHour } from '../src/readings/store.js';

const port = Number(process.env.TEST_MONGO_PORT);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Set a local TEST_MONGO_PORT.');
const db = 'verdance_reports_test_' + randomBytes(8).toString('hex');
const connect = () => mongoose.connect('mongodb://127.0.0.1:' + port + '/' + db,
  { autoIndex: false, serverSelectionTimeoutMS: 4000 });
const user = { _id: randomBytes(12).toString('hex'), role: viewer, authVersion: 0 };
const auth = { users: { byId: async () => user }, secret: randomBytes(32).toString('hex'), cost: 4 };
const token = sessions(auth.users, auth.secret).issue(user).token;
const api = request(createApp({ auth, simulator: {} }));
const route = '/api/readings/summary';
const get = query => api.get(route).auth(token, { type: 'bearer' }).query(query);
const midnight = Math.floor(Date.now() / 86400000) * 86400000;
const date = offset => new Date(midnight + offset).toISOString();

try {
  await connect();
  await prepareReadings();
  const stationId = 'VD-AQ-999';
  const sensor = await Sensor.create({ stationId, group: 'climate', label: 'Demo climate' });
  const sensorId = String(sensor._id);
  const batch = (ms, temp) => ({
    sampledAt: date(ms), simulated: true, intervalMs: 30000, rejected: 0,
    readings: [{ stationId, sensorId, group: 'climate', values: { temp, humidity: 65 } }],
  });  await api.get(route).expect(401);
  await get({ recent: '2' }).expect(400);
  await get({ unknown: 'x' }).expect(400);
  assert.deepEqual((await get({}).expect(200)).body.rows, []);
  const hour = 3600000;
  const day = 24 * hour;
  await persistBatch(batch(-4 * day, -3));
  await persistBatch(batch(-4 * day + 30000, 0));
  await persistBatch(batch(-4 * day + hour, 12));
  const current = Math.floor((Date.now() - midnight) / hour) * hour;
  await persistBatch(batch(current - hour, 0));
  await persistBatch(batch(current, 9));
  const summary = (await get({}).expect('Cache-Control', 'no-store').expect(200)).body;
  assert.equal(summary.simulated, true);
  assert.equal(summary.rows.length, 3);
  const older = summary.rows.find(r => r.ts === midnight - 4 * day);
  assert.deepEqual(older, { sensorId, ts: midnight - 4 * day, count: 3,
    sum: { temp: 9, humidity: 195 }, min: { temp: -3, humidity: 65 }, max: { temp: 12, humidity: 65 } });
  const recent = (await get({ recent: '1' }).expect(200)).body;
  assert.equal(recent.rows.length, 2);
  assert.equal(recent.rows.find(r => r.ts === midnight + current - hour).min.temp, 0);
  const stations = attachHistory([{ id: stationId, name: 'Test', sensors: [{ id: sensorId }] }], summary);
  const range = { preset: '7d' };
  assert.equal(summarize(stations, 'temp', range).avg, 3.6);
  const report = JSON.parse(makeExport(stations, ['climate'], range, 'json').content);
  assert.equal(report.rows[0].temp_mean, 3);
  assert.equal(report.rows[0].climate_count, 3);
  assert.equal(report.rows[0].temp_min, -3);
  await Sensor.deleteOne({ _id: sensorId });
  assert.ok(await ReadingHour.countDocuments());
  assert.deepEqual((await get({}).expect(200)).body.rows, []);
  console.log('PASS - authenticated summary, UTC buckets, saved totals, recent query, report and removed sensor.');
} finally {
  if (mongoose.connection.name === db && mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
