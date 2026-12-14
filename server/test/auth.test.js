import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { User, viewer, administrator } from '../src/auth/users.js';
import { readJwtSecret } from '../src/auth/session.js';

const account = {
  name: 'Station Tester', email: 'Student@Example.org',
  password: 'temporary fixture passphrase',
};

// A fresh repository per test. HTTP, validation, Mongoose defaults, bcrypt and JWT are real.
function fixture() {
  const rows = new Map();
  const users = {
    create: async fields => {
      const doc = new User(fields);
      await doc.validate();
      const row = doc.toObject();
      if (rows.has(row.email)) throw Object.assign(new Error(), { code: 11000 });
      rows.set(row.email, row);
      return row;
    },
    credentials: async email => rows.get(email),
    byId: async id => [...rows.values()].find(user => String(user._id) === id),
    update: async (user, fields) => Object.assign(user, fields),
    revoke: async user => { user.authVersion += 1; },
    count: async () => rows.size,
  };
  const secret = randomBytes(32).toString('hex');
  const app = createApp({
    clientOrigin: 'http://127.0.0.1:5173', databaseReady: async () => true,
    auth: { users, secret, cost: 4 },
  });
  const api = request(app);
  const register = (body = account) => api.post('/api/auth/register').send(body);
  const login = (body = { email: account.email, password: account.password }) =>
    api.post('/api/auth/login').send(body);
  return { rows, api, secret, register, login };
}

test('reject missing and weak signing secrets', () => {
  assert.throws(() => readJwtSecret({}));
  assert.throws(() => readJwtSecret({ JWT_SECRET: 'short' }));
});

test('registration hashes the password, normalises email and starts with viewer access', async () => {
  const { rows, register } = fixture();
  const { body } = await register().expect(201);
  const user = rows.get('student@example.org');
  assert.equal(await bcrypt.compare(account.password, user.passwordHash), true);
  assert.equal(user.password, undefined);
  assert.equal(body.user.role, viewer);
  assert.ok(body.token && body.expiresAt > Date.now());
  assert.doesNotMatch(JSON.stringify(body), /passwordHash|authVersion|passphrase/);
});

test('successful registrations count towards a separate limit from login', async () => {
  const { register, login, rows } = fixture();
  for (let i = 0; i < 15; i++) {
    await register({ ...account, email: 'user' + i + '@example.test' }).expect(201);
  }
  await register({ ...account, email: 'extra@example.test' }).expect(429);
  assert.equal(rows.size, 15);
  await login({ email: 'user0@example.test', password: account.password }).expect(200);
});

test('duplicate email in different case returns conflict', async () => {
  const { register } = fixture();
  await register().expect(201);
  await register({ ...account, email: account.email.toLowerCase() }).expect(409);
});

test('registration refuses role fields, malformed inputs and overlong UTF-8 passwords', async () => {
  const { register, rows } = fixture();
  for (const patch of [{ role: administrator }, { password: 'short' }, { password: '♥'.repeat(25) },
    { name: ' ' }, { email: {} }, { authVersion: 1 }]) {
    await register({ ...account, ...patch }).expect(400);
  }
  assert.equal(rows.size, 0);
});

test('valid login returns a new session and grants access to own profile', async () => {
  const { register, login, api } = fixture();
  const first = await register().expect(201);
  const { body } = await login().expect(200);
  assert.notEqual(body.token, first.body.token);
  await api.get('/api/me').auth(body.token, { type: 'bearer' }).expect(200, first.body.user);
});

test('invalid login returns the same message for unknown email and incorrect password', async () => {
  const { register, login } = fixture();
  await register().expect(201);
  const wrong = await login({ email: account.email, password: 'wrong' }).expect(401);
  await login({ email: 'missing@example.org', password: 'wrong' }).expect(401, wrong.body);
});

test('missing, invalid and expired credentials are rejected', async () => {
  const { register, api, secret } = fixture();
  const { body } = await register();
  await api.get('/api/me').expect(401);
  await api.get('/api/me').auth('invalid', { type: 'bearer' }).expect(401);
  const expired = jwt.sign({ version: 0 }, secret, {
    subject: body.user.id, expiresIn: -1, issuer: 'verdance-api', audience: 'verdance-client',
  });
  await api.get('/api/me').auth(expired, { type: 'bearer' }).expect(401);
});

test('only editable fields are accepted and edits stay with their owner', async () => {
  const { register, api } = fixture();
  const first = await register().expect(201);
  const second = await register({ ...account, email: 'another@example.org' }).expect(201);
  const edit = patch => api.patch('/api/me').auth(first.body.token, { type: 'bearer' }).send(patch);
  for (const fields of [{ role: administrator }, { email: 'a@b.org' }, { id: second.body.user.id },
    { bio: 'x'.repeat(281) }, {}]) await edit(fields).expect(400);
  const { body } = await edit({ name: 'New Name', bio: 'Testing' }).expect(200);
  assert.equal(body.name, 'New Name');
  assert.equal(body.role, viewer);
  await api.get('/api/me').auth(second.body.token, { type: 'bearer' }).expect(200, second.body.user);
});

test('admin endpoint checks the current database role', async () => {
  const { register, api, rows } = fixture();
  const { body } = await register().expect(201);
  const count = () => api.get('/api/admin/account-count').auth(body.token, { type: 'bearer' });
  await count().expect(403);
  rows.get(body.user.email).role = administrator;
  await count().expect(200, { count: 1 });
  rows.get(body.user.email).role = viewer;
  await count().expect(403);
});

test('signing out revokes tokens from both sessions, then a fresh login succeeds', async () => {
  const { register, login, api } = fixture();
  const first = await register().expect(201);
  const second = await login().expect(200);
  await api.post('/api/auth/logout').auth(first.body.token, { type: 'bearer' }).expect(204);
  for (const session of [first, second]) {
    await api.get('/api/me').auth(session.body.token, { type: 'bearer' }).expect(401);
  }
  const fresh = await login().expect(200);
  await api.get('/api/me').auth(fresh.body.token, { type: 'bearer' }).expect(200);
});

test('limits repeated invalid account requests', async () => {
  const { login } = fixture();
  for (let i = 0; i < 15; i++) await login({}).expect(400);
  await login({}).expect(429);
});
