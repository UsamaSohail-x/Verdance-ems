import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { sessions } from '../src/auth/session.js';
import { viewer, administrator } from '../src/auth/users.js';
import { initialSensors, Sensor } from '../src/sensors/model.js';
import { presentStation } from '../src/stations/model.js';
import { stations } from '../src/stations/seed-data.js';

const path = '/api/sensors';
const id = randomBytes(12).toString('hex');
const detail = path + '/' + id;
const fields = { stationId: 'VD-AQ-101', group: 'air', label: 'Test air', enabled: true };
function setup(role = administrator) {
  const secret = randomBytes(32).toString('hex');
  const user = { _id: randomBytes(12).toString('hex'), role, authVersion: 0 };
  const users = { byId: async () => user };
  const token = sessions(users, secret).issue(user).token;
  let record;
  const sensors = {
    list: stationId => record && (!stationId || record.stationId === stationId) ? [record] : [],
    get: key => key === id && record,
    create(data) {
      if (data.stationId !== fields.stationId) return null;
      if (record) throw Object.assign(new Error('Duplicate'), { code: 11000 });
      record = { _id: id, __v: 0, ...data };
      return record;
    },
    update: (key, data) => key === id && record && Object.assign(record, data),
    remove(key) {
      const saved = this.get(key);
      if (saved) record = null;
      return saved;
    },
  };
  const api = request(createApp({ auth: { secret, users, cost: 4 }, sensors }));
  const send = (method, url) => api[method](url).auth(token, { type: 'bearer' });
  return { api, send, user };
}

test('13 stations produce 25 valid sensors with one of each type per site', async () => {
  const rows = stations.flatMap(st => initialSensors(st.id, st.groups));
  assert.equal(rows.length, 25);
  assert.equal(new Set(rows.map(s => s.stationId + s.group)).size, 25);
  for (const row of rows) await new Sensor(row).validate();
});

test('sensor reads require a current session and writes require the administrator role', async () => {
  const { api, send, user } = setup(viewer);
  await api.get(path).expect(401);
  await api.get(detail).expect(401);
  await send('get', path).expect(200, []);
  await send('post', path).send(fields).expect(403);
  await send('patch', detail).send({ enabled: false }).expect(403);
  await send('delete', detail).expect(403);
  user.authVersion++;
  await send('get', path).expect(401);
});

test('create, filter, rename, pause and delete with stable identity', async () => {
  const { send } = setup();
  const expected = { id, ...fields };
  await send('post', path).send(fields).expect(201, expected);
  await send('get', path + '?stationId=' + fields.stationId).expect(200, [expected]);
  await send('get', path + '?stationId=VD-AQ-102').expect(200, []);
  const changes = { label: 'Air revised', enabled: false };
  await send('patch', detail).send(changes).expect(200, { ...expected, ...changes });
  await send('get', detail).expect(200, { ...expected, ...changes });
  await send('delete', detail).expect(204);
  await send('get', detail).expect(404);
  await send('delete', detail).expect(404);
  await send('patch', detail).send(changes).expect(404);
});

test('reject duplicate sensors and unknown parent stations', async () => {
  const { send } = setup();
  await send('post', path).send({ ...fields, stationId: 'VD-AA-999' }).expect(404);
  await send('post', path).send(fields).expect(201);
  await send('post', path).send(fields).expect(409);
});

test('reject unsupported groups, malformed IDs, query operators and ownership edits', async () => {
  const { send } = setup();
  for (const data of [{ label: ' ' }, { group: 'power' }, { stationId: { $ne: null } },
    { enabled: 'yes' }, { label: 'x'.repeat(61) }, { role: administrator }]) {
    await send('post', path).send({ ...fields, ...data }).expect(400);
  }
  for (const patch of [{}, { stationId: fields.stationId }, { group: 'noise' }, { $set: { enabled: true } }]) {
    await send('patch', detail).send(patch).expect(400);
  }
  await send('get', path + '/invalid').expect(400);
  await send('get', path + '?stationId[$ne]=bad').expect(400);
});

test('paused sensors remain visible but do not contribute to monitored groups', () => {
  const record = { sensors: [{ ...fields, _id: id, enabled: false }] };
  assert.deepEqual(presentStation(record).groups, []);
  assert.equal(presentStation(record).sensors.length, 1);
  record.sensors[0].enabled = true;
  assert.deepEqual(presentStation(record).groups, ['air']);
});
