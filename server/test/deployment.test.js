import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { operatorConfig } from '../scripts/operator-config.js';
import { createApp } from '../src/app.js';

const mockFile = name => () => [
  'MONGODB_DB=' + name,
  'MONGODB_URI=mongodb+srv://example:<db_password>@example.mongodb.net/',
  'MONGODB_PASSWORD=sample-only',
].join('\n');

test('demo uses its own file and ignores development values in the terminal', () => {
  const config = operatorConfig(true, { MONGODB_DB: 'verdance_dev', MONGODB_PASSWORD: 'other' }, file => {
    assert.ok(file.pathname.endsWith('/server/.env.demo'));
    return mockFile('verdance_demo')();
  });
  assert.equal(config.dbName, 'verdance_demo');
  assert.ok(config.uri.includes('sample-only'));
  assert.equal(operatorConfig(false, {}, mockFile('verdance_dev')).dbName, 'verdance_dev');
});

test('operator commands reject swapped targets, Northflank and production', () => {
  assert.throws(() => operatorConfig(true, {}, mockFile('verdance_dev')), /Wrong database/);
  assert.throws(() => operatorConfig(false, {}, mockFile('verdance_demo')), /Wrong database/);
  for (const env of [{ NODE_ENV: 'production' }, { NF_PROJECT_ID: 'verdance' }]) {
    assert.throws(() => operatorConfig(true, env, mockFile('verdance_demo')), /locally/);
  }
});

test('only the hosted configuration trusts one proxy for login rate limiting', async () => {
  const auth = { users: {}, secret: 'x'.repeat(64), cost: 4 };
  assert.equal(createApp({}).get('trust proxy'), false);
  const app = createApp({ northflankProxy: true, auth });
  assert.equal(app.get('trust proxy'), 1);
  const login = ip => request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send({});
  for (let i = 0; i < 15; i++) await login('192.0.2.1').expect(400);
  await login('192.0.2.1').expect(429);
  await login('192.0.2.2').expect(400);
});
