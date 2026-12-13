import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { sessions } from '../src/auth/session.js';
import { administrator, viewer } from '../src/auth/users.js';
import { validThreshold } from '../src/rules/model.js';

const path = '/api/alert-rules';
const id = randomBytes(12).toString('hex');
const detail = path + '/' + id;
const input = { sensorId: randomBytes(12).toString('hex'), metric: 'temp',
  threshold: -2.5, operator: 'lt', severity: 'warning', enabled: true };

function setup(role = administrator) {
  const secret = randomBytes(32).toString('hex');
  const user = { _id: randomBytes(12).toString('hex'), role, authVersion: 0 };
  const users = { byId: async () => user };
  const token = sessions(users, secret).issue(user).token;
  let saved = null;
  const rules = {
    list: () => saved ? [saved] : [],
    get: () => saved,
    create(data, createdBy) {
      assert.equal(createdBy, user._id);
      saved = { ...data, createdBy, _id: id };
      return saved;
    },
    update: (_, data) => saved && Object.assign(saved, data),
    remove() {
      const old = saved;
      saved = null;
      return old;
    },
  };
  const api = request(createApp({ auth: { users, secret, cost: 4 }, rules }));
  return { api, send: (method, url) => api[method](url).auth(token, { type: 'bearer' }) };
}

test('rules require sign-in and viewers cannot create, edit or delete', async () => {
  const { api, send } = setup(viewer);
  await api.get(path).expect(401);
  await send('get', path).expect(200);
  await send('post', path).send(input).expect(403);
  await send('patch', detail).send({ enabled: false }).expect(403);
  await send('delete', detail).expect(403);
});

test('rule CRUD returns public fields and supports pause and resume', async () => {
  const { send } = setup();
  const expected = { ...input, id };
  await send('post', path).send(input).expect(201, expected);
  assert.deepEqual((await send('get', path).expect(200)).body.rules, [expected]);
  await send('get', detail).expect(200, expected);
  await send('patch', detail).send({ enabled: false }).expect(200, { ...expected, enabled: false });
  await send('patch', detail).send({ enabled: true }).expect(200, expected);
  await send('delete', detail).expect(204);
  await send('get', detail).expect(404);
  await send('delete', detail).expect(404);
});

test('reject invalid comparisons, values, extra fields and changes of sensor or metric', async () => {
  const { send } = setup();
  for (const bad of [{ threshold: '10' }, { threshold: { $gt: 1 } }, { severity: 'urgent' },
    { metric: 'other' }, { operator: '>=' }, { enabled: 1 }, { createdBy: id }, { sensorId: 'bad' }]) {
    await send('post', path).send({ ...input, ...bad }).expect(400);
  }
  for (const bad of [{}, { sensorId: id }, { metric: 'ph' }, { $set: { enabled: false } }]) {
    await send('patch', detail).send(bad).expect(400);
  }
  await send('get', path + '/bad').expect(400);
});

test('metric compatibility and bounds cover all four simulated sensor types', () => {
  for (const [group, metric, limit] of [['air', 'aqi', 500], ['noise', 'noise', 160],
    ['climate', 'humidity', 100], ['water', 'ph', 14]]) {
    assert.equal(validThreshold(group, metric, limit), true);
    assert.equal(validThreshold(group, metric, limit + 1), false);
  }
  assert.equal(validThreshold('air', 'ph', 7), false);
  assert.equal(validThreshold('climate', 'temp', -2.5), true);
  assert.equal(validThreshold('noise', 'noise', NaN), false);
});
