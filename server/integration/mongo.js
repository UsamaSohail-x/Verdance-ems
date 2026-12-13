// Run with a disposable local MongoDB only. This script never loads server/.env.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { User, mongoUsers } from '../src/auth/users.js';
import { createApp } from '../src/app.js';

const port = Number(process.env.TEST_MONGO_PORT);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Set TEST_MONGO_PORT for a local test instance.');
const dbName = 'verdance_test_' + randomBytes(8).toString('hex');
const url = 'mongodb://127.0.0.1:' + port + '/' + dbName;
const connect = () => mongoose.connect(url, { autoIndex: false, serverSelectionTimeoutMS: 4000 });
const account = { name: 'Example User', email: 'test@example.org', password: randomBytes(20).toString('hex') };
const api = request(createApp({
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
  console.log('PASS: local MongoDB, unique email, hash, profile persistence after reconnect, permissions and sign-out.');
} finally {
  if (mongoose.connection.name === dbName && mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
  }
  await mongoose.disconnect();
}
