import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { administrator, viewer } from '../src/auth/users.js';
import { sessions } from '../src/auth/session.js';
import { Station } from '../src/stations/model.js';
import { stations } from '../src/stations/seed-data.js';

const path = '/api/stations';
const fields = { id: 'VD-AQ-110', name: 'Test Park', area: 'Test area', setting: 'Park',
  lat: 53.48, lng: -2.24, status: 'active', groups: ['air', 'noise'] };
const url = path + '/' + fields.id;

function setup(role = administrator) {
  const user = { _id: randomBytes(12).toString('hex'), role, authVersion: 0 };
  const users = { byId: async id => id === user._id ? user : null };
  const secret = randomBytes(32).toString('hex');
  const token = sessions(users, secret).issue(user).token;
  const records = new Map();
  const app = createApp({
    auth: { users, secret, cost: 4 },
    stations: {
      list: () => [...records.values()],
      get: id => records.get(id),
      create({ id, groups, ...data }) {
        if (records.has(id)) throw Object.assign(new Error('Duplicate'), { code: 11000 });
        const sensors = groups.map(group => ({ _id: group, group, enabled: true }));
        const saved = { _id: id, ...data, sensors, __v: 0 };
        records.set(id, saved);
        return saved;
      },
      update: (id, data) => records.has(id) && Object.assign(records.get(id), data),
      remove: id => records.delete(id),
    },
  });
  const api = request(app);
  const send = (method, route) => api[method](route).auth(token, { type: 'bearer' });
  return { api, send, user };
}

test('all 13 demonstration stations have unique codes and pass model validation', async () => {
  assert.equal(stations.length, 13);
  assert.equal(new Set(stations.map(s => s.id)).size, 13);
  for (const { id, ...data } of stations) await new Station({ _id: id, ...data }).validate();
});

test('unauthenticated clients cannot list or change stations', async () => {
  const { api } = setup();
  await api.get(path).expect(401);
  await api.post(path).send(fields).expect(401);
});

test('viewers can list stations but cannot create, edit or delete', async () => {
  const { send } = setup(viewer);
  await send('get', path).expect(200, []);
  await send('post', path).send(fields).expect(403);
  await send('patch', url).send({ status: 'offline' }).expect(403);
  await send('delete', url).expect(403);
});

test('administrator CRUD, duplicate protection and public response fields', async () => {
  const { send } = setup();
  const expected = { ...fields, sensors: fields.groups.map(group => ({ id: group, group, enabled: true })) };
  await send('post', path).send(fields).expect(201, expected);
  await send('post', path).send(fields).expect(409);
  await send('get', path).expect(200, [expected]);
  const changed = { ...expected, status: 'maintenance' };
  await send('patch', url).send({ status: changed.status }).expect(200, changed);
  await send('get', url).expect(200, changed);
  await send('delete', url).expect(204);
  await send('get', url).expect(404);
  await send('patch', url).send({ name: 'New name' }).expect(404);
  await send('delete', url).expect(404);
});

test('invalid codes, coordinates, groups, protected and unknown fields are rejected', async () => {
  const { send } = setup();
  for (const input of [{ id: 'bad' }, { groups: [] }, { groups: ['air', 'air'] },
    { groups: ['other'] }, { status: 'unknown' }, { lat: 91 }, { lng: -181 }, { lat: '2' },
    { profile: {} }, { name: '  ' }, { installed: '2020-01-01' }, { area: { $ne: null } }]) {
    await send('post', path).send({ ...fields, ...input }).expect(400);
  }
  await send('get', path + '/bad').expect(400);
  for (const input of [{}, { groups: ['noise'] }, { id: fields.id }, { $set: { name: 'Test' } }, { image: '/test' }]) {
    await send('patch', url).send(input).expect(400);
  }
});

test('role and revocation checks apply to existing station sessions', async () => {
  const { send, user } = setup();
  user.role = viewer;
  await send('post', path).send(fields).expect(403);
  user.authVersion++;
  await send('get', path).expect(401);
});
