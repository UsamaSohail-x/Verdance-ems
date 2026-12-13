// Disposable local replica set only. This test never loads the development .env.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { sessions } from '../src/auth/session.js';
import { administrator } from '../src/auth/users.js';
import { createApp } from '../src/app.js';
import { mongoStations, Station } from '../src/stations/model.js';
import { mongoSensors } from '../src/sensors/repository.js';
import { Sensor } from '../src/sensors/model.js';
import { mongoRules } from '../src/rules/repository.js';
import { AlertRule } from '../src/rules/model.js';

const port = Number(process.env.TEST_MONGO_PORT);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Set a local TEST_MONGO_PORT.');
const db = 'verdance_rules_test_' + randomBytes(8).toString('hex');
const connect = () => mongoose.connect('mongodb://127.0.0.1:' + port + '/' + db,
  { autoIndex: false, serverSelectionTimeoutMS: 4000 });
const user = { _id: randomBytes(12).toString('hex'), role: administrator, authVersion: 0 };
const auth = { users: { byId: async () => user }, secret: randomBytes(32).toString('hex'), cost: 4 };
const token = sessions(auth.users, auth.secret).issue(user).token;
const api = request(createApp({ auth, rules: mongoRules, stations: mongoStations, sensors: mongoSensors }));
const send = (method, url) => api[method](url).auth(token, { type: 'bearer' });
const base = '/api/alert-rules';
try {
  await connect();
  await Station.createCollection();
  await Sensor.createIndexes();
  await AlertRule.createIndexes();
  const station = await mongoStations.create({ id: 'VD-AQ-999', name: 'Rule test', area: 'Demo', setting: 'Park',
    lat: 53.48, lng: -2.23, groups: ['air'], status: 'active' });
  const sensorId = String(station.sensors[0]._id);
  const data = { sensorId, metric: 'aqi', threshold: 100, severity: 'warning', operator: 'gt', enabled: true };
  await send('post', base).send({ ...data, metric: 'ph', threshold: 7 }).expect(400);
  await send('post', base).send({ ...data, sensorId: randomBytes(12).toString('hex') }).expect(404);
  const rule = (await send('post', base).send(data).expect(201)).body;
  const path = base + '/' + rule.id;
  assert.equal(String((await AlertRule.findById(rule.id)).createdBy), user._id);
  await send('post', base).send({ ...data, severity: 'critical' }).expect(409);
  await send('patch', path).send({ threshold: 501 }).expect(400);
  await send('patch', path).send({ enabled: false, threshold: 80 }).expect(200);
  await mongoose.disconnect();
  await connect();
  await send('get', path).expect(200, { ...rule, threshold: 80, enabled: false });
  await send('delete', '/api/sensors/' + sensorId).expect(409);
  await send('delete', '/api/stations/VD-AQ-999').expect(409);
  assert.equal(await Station.countDocuments(), 1);
  assert.equal(await Sensor.countDocuments(), 1);
  await send('delete', path).expect(204);
  await send('get', path).expect(404);
  await send('delete', '/api/sensors/' + sensorId).expect(204);
  await send('delete', '/api/stations/VD-AQ-999').expect(204);
  console.log('PASS: persisted rule CRUD, duplicates, metric validation and linked deletion protection.');
} finally {
  if (mongoose.connection.name === db && mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
