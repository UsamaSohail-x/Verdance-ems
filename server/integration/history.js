// Use a disposable local replica set only. No development credentials are read.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { sessions } from '../src/auth/session.js';
import { viewer } from '../src/auth/users.js';
import { Sensor } from '../src/sensors/model.js';
import { seedStations } from '../src/stations/seed.js';
import { mongoStations, presentStation } from '../src/stations/model.js';
import { createSimulator } from '../src/simulation/simulator.js';
import { prepareReadings, persistBatch, Reading, ReadingHour } from '../src/readings/store.js';

const port = Number(process.env.TEST_MONGO_PORT);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Set a local TEST_MONGO_PORT.');
const db = 'verdance_history_test_' + randomBytes(8).toString('hex');
const connect = () => mongoose.connect('mongodb://127.0.0.1:' + port + '/' + db,
  { autoIndex: false, serverSelectionTimeoutMS: 4000 });
const user = { _id: randomBytes(12).toString('hex'), role: viewer, authVersion: 0 };
const auth = { users: { byId: async () => user }, secret: randomBytes(32).toString('hex'), cost: 4 };
const token = sessions(auth.users, auth.secret).issue(user).token;
const api = request(createApp({ auth, simulator: {} }));
const route = '/api/readings/history';
const get = query => api.get(route).auth(token, { type: 'bearer' }).query(query);
const midnight = Math.floor(Date.now() / 86400000) * 86400000;
const date = offset => new Date(midnight + offset).toISOString();
const today = date(0).slice(0, 10);

try {
  await connect();
  await prepareReadings();
  const stationId = 'VD-AQ-999';
  const sensor = await Sensor.create({ stationId, group: 'climate', label: 'Demo climate' });
  const sensorId = String(sensor._id);
  const batch = (ms, temp) => ({
    sampledAt: date(ms), simulated: true, intervalMs: 30000, rejected: 0,
    readings: [{ stationId, sensorId, group: 'climate', values: { temp, humidity: 65 } }],
  });
  await persistBatch(batch(-30000, -1));
  await persistBatch(batch(0, 10));
  await persistBatch(batch(30000, 14));
  const duplicate = await persistBatch(batch(32000, 30));
  assert.deepEqual(duplicate, batch(30000, 14));
  await persistBatch(batch(3600000, 21));
  await assert.rejects(persistBatch(batch(7200000, 999)));
  assert.equal(await Reading.countDocuments(), 4);
  assert.equal(await ReadingHour.countDocuments(), 3);
  for (const [model, days] of [[Reading, 2], [ReadingHour, 190]]) {
    assert.ok((await model.collection.indexes()).some(index => index.expireAfterSeconds === days * 86400));
  }
  await mongoose.disconnect();
  await connect();
  const query = { sensorId, metric: 'temp', from: today, to: today };
  await api.get(route).query(query).expect(401);
  await get({ ...query, metric: 'aqi' }).expect(400);
  await get({ ...query, sensorId: randomBytes(12).toString('hex') }).expect(404);
  const daily = (await get(query).expect(200)).body;
  assert.deepEqual(daily.points, [{ start: date(0), min: 10, max: 21, count: 3, average: 15 }]);
  const hourly = (await get({ ...query, bucket: 'hour' }).expect(200)).body;
  assert.deepEqual(hourly.points.map(p => p.average), [12, 21]);
  await seedStations();
  // Give the simulated clock a full hour after the newly seeded sensors exist.
  const capture = Math.floor(Date.now() / 3600000) * 3600000 + 7200000;
  const captureDate = new Date(capture).toISOString().slice(0, 10);
  const simulator = createSimulator({
    interval: 30000, persist: persistBatch, now: () => capture,
    loadStations: async () => (await mongoStations.list()).map(presentStation),
  });
  await simulator.tick();
  const snapshot = simulator.latest();
  assert.equal(snapshot.readings.length, 18);
  assert.equal(await ReadingHour.countDocuments({ hour: new Date(snapshot.sampledAt) }), 18);
  const air = snapshot.readings.find(row => row.group === 'air');
  const history = await get({ from: captureDate, to: captureDate, sensorId: air.sensorId, metric: 'aqi' }).expect(200);
  assert.equal(history.body.points[0].average, air.values.aqi);
  await simulator.stop();
  console.log('PASS: saved all 18 reporting sensors and retrieved the simulator AQI through the history API.');
  console.log('PASS: reconnect, unique sampling slots, TTL indexes, UTC boundaries, permissions and weighted summaries.');
} finally {
  if (mongoose.connection.name === db && mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
