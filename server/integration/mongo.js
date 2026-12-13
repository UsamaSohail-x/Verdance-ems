import { Station } from '../src/stations/model.js';
import { stations } from '../src/stations/seed-data.js';
import { Sensor } from '../src/sensors/model.js';
import { mongoSensors } from '../src/sensors/repository.js';
import { migrateSensors } from '../src/sensors/migrate.js';
import { seedStations } from '../src/stations/seed.js';
import { mongoStations } from '../src/stations/model.js';
// Run with a disposable local MongoDB only. This script never loads server/.env.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { User, mongoUsers } from '../src/auth/users.js';
import { createApp } from '../src/app.js';
import { changeAdminRole } from '../scripts/admin-role.js';

const port = Number(process.env.TEST_MONGO_PORT);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Set TEST_MONGO_PORT for a local test instance.');
const dbName = 'verdance_test_' + randomBytes(8).toString('hex');
const url = 'mongodb://127.0.0.1:' + port + '/' + dbName;
const connect = () => mongoose.connect(url, { autoIndex: false, serverSelectionTimeoutMS: 4000 });
const account = { name: 'Example User', email: 'test@example.org', password: randomBytes(20).toString('hex') };
const api = request(createApp({
  stations: mongoStations, sensors: mongoSensors,
  clientOrigin: 'http://127.0.0.1:5173', databaseReady: async () => true,
  auth: { users: mongoUsers, secret: randomBytes(32).toString('hex') },
}));

try {
  await connect();
  await User.createIndexes();
  const { body } = await api.post('/api/auth/register').send(account).expect(201);
  await api.post('/api/auth/register').send(account).expect(409);
  const saved = await User.collection.findOne({ email: account.email });
  assert.equal(saved.password, undefined);
  assert.ok(saved.passwordHash.startsWith('$2'));
  await api.patch('/api/me').auth(body.token, { type: 'bearer' }).send({ name: 'Updated Tester' }).expect(200);
  await mongoose.disconnect();
  await connect();
  const login = await api.post('/api/auth/login').send({ email: account.email, password: account.password }).expect(200);
  assert.equal(login.body.user.name, 'Updated Tester');
  await api.get('/api/admin/account-count').auth(body.token, { type: 'bearer' }).expect(403);
  await api.post('/api/auth/logout').auth(login.body.token, { type: 'bearer' }).expect(204);
  await api.get('/api/me').auth(body.token, { type: 'bearer' }).expect(401);
  const grant = { model: User, action: 'grant', id: body.user.id, email: account.email, confirm: async () => 'GRANT' };
  assert.equal(await changeAdminRole({ ...grant, email: 'wrong@example.org' }), 'missing');
  assert.equal(await changeAdminRole({ ...grant, confirm: async () => '' }), 'cancelled');
  const signIn = async () => (await api.post('/api/auth/login')
    .send({ email: account.email, password: account.password }).expect(200)).body.token;
  const count = token => api.get('/api/admin/account-count').auth(token, { type: 'bearer' });
  const oldToken = await signIn();
  await count(oldToken).expect(403);
  const base = '/api/stations';
  const read = (path, token) => api.get(path).auth(token, { type: 'bearer' });
  // Reproduce the previous schema. A conflict on the second station must
  // roll back the changes already made to the first one.
  await Station.insertMany(stations.map(({ id, ...values }) => ({ _id: id, ...values })));
  await Sensor.createIndexes();
  const conflict = await Sensor.create({ stationId: stations[1].id, group: 'air', label: 'Conflict' });
  await assert.rejects(migrateSensors(), error => error.code === 11000);
  assert.equal(await Station.countDocuments({ groups: { $exists: true } }), 13);
  assert.equal(await Sensor.countDocuments(), 1);
  await Sensor.deleteOne({ _id: conflict._id });
  assert.deepEqual(await migrateSensors(), { migrated: 13, inserted: 25 });
  assert.equal(await Station.countDocuments({ groups: { $exists: true } }), 0);
  assert.equal(await seedStations(), 0);
  const sensors = '/api/sensors';
  assert.equal((await read(sensors, oldToken).expect(200)).body.length, 25);
  await api.post(sensors).auth(oldToken, { type: 'bearer' }).send({}).expect(403);
  const list = await read(base, oldToken).expect(200);
  assert.equal(list.body.length, 13);
  await api.delete(base + '/VD-AQ-101').auth(oldToken, { type: 'bearer' }).expect(403);
  assert.equal(await changeAdminRole(grant), 'changed');
  assert.equal(await changeAdminRole(grant), 'unchanged');
  await count(oldToken).expect(401);
  const adminToken = await signIn();
  await count(adminToken).expect(200, { count: 1 });
  const admin = (method, path) => api[method](path).auth(adminToken, { type: 'bearer' });
  const original = base + '/VD-AQ-101';
  await admin('patch', original).send({ name: 'Edited Piccadilly' }).expect(200);
  const sample = { id: 'VD-AQ-110', name: 'Test Station', area: 'Test area', setting: 'Park',
    lat: 53.48, lng: -2.24, status: 'active', groups: ['air'] };
  const path = base + '/' + sample.id;
  await admin('post', base).send(sample).expect(201);
  await admin('post', base).send(sample).expect(409);
  await admin('patch', path).send({ status: 'maintenance' }).expect(200);
  await admin('patch', path).send({ groups: ['climate'] }).expect(400);
  const filtered = sensors + '?stationId=' + sample.id;
  const first = (await admin('get', filtered).expect(200)).body;
  assert.equal(first.length, 1);
  assert.equal(first[0].group, 'air');
  const oldSensor = sensors + '/' + first[0].id;
  await admin('delete', oldSensor).expect(204);
  await admin('get', oldSensor).expect(404);
  assert.deepEqual((await admin('get', path).expect(200)).body.groups, []);
  assert.deepEqual(await migrateSensors(), { migrated: 0, inserted: 0 });
  assert.deepEqual((await admin('get', filtered).expect(200)).body, []);
  const device = { stationId: sample.id, group: 'climate', label: 'Demo', enabled: true };
  await admin('post', sensors).send({ ...device, stationId: 'VD-AA-999' }).expect(404);
  const created = (await admin('post', sensors).send(device).expect(201)).body;
  await admin('post', sensors).send(device).expect(409);
  const sensorPath = sensors + '/' + created.id;
  await admin('patch', sensorPath).send({ enabled: false, label: 'Climate test' }).expect(200);
  const paused = (await admin('get', path).expect(200)).body;
  assert.deepEqual(paused.groups, []);
  assert.equal(paused.sensors[0].enabled, false);
  assert.deepEqual(await migrateSensors(), { migrated: 0, inserted: 0 });
  assert.equal(await seedStations(), 0);
  await mongoose.disconnect();
  await connect();
  assert.equal((await read(original, adminToken).expect(200)).body.name, 'Edited Piccadilly');
  const savedSensor = (await read(sensorPath, adminToken).expect(200)).body;
  assert.equal(savedSensor.label, 'Climate test');
  assert.equal(savedSensor.enabled, false);
  await admin('patch', sensorPath).send({ enabled: true }).expect(200);
  const changed = (await read(path, adminToken).expect(200)).body;
  assert.equal(changed.status, 'maintenance');
  assert.deepEqual(changed.groups, ['climate']);
  await admin('delete', path).expect(204);
  await read(path, adminToken).expect(404);
  await admin('get', sensorPath).expect(404);
  assert.equal(await Sensor.countDocuments(), 25);
  await admin('delete', original).expect(204);
  assert.equal(await Sensor.countDocuments(), 22);
  assert.equal(await seedStations(), 1);
  assert.equal(await Sensor.countDocuments(), 25);
  console.log('PASS: sensor migration, rollback, idempotence, CRUD, pause, duplicate rejection, reconnect and cascade.');
  assert.equal((await read(base, adminToken).expect(200)).body.length, 13);
  console.log('PASS: station seed, viewer permissions, CRUD, unique codes, repeat seed and persistence after reconnect.');
  assert.equal(await changeAdminRole({ ...grant, action: 'revoke', confirm: async () => 'REVOKE' }), 'changed');
  await count(adminToken).expect(401);
  await count(await signIn()).expect(403);
  console.log('PASS: grant, revoke, account matching, cancellation, repeat grant and token invalidation.');
  console.log('PASS: local MongoDB, unique email, hash, profile persistence after reconnect, permissions and sign-out.');
} finally {
  if (mongoose.connection.name === dbName && mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
  }
  await mongoose.disconnect();
}
