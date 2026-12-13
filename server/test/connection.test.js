import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readConfig } from '../src/config.js';
import { checkDatabase } from '../src/readiness.js';

const settings = {
  PORT: '5000',
  CLIENT_ORIGIN: 'http://127.0.0.1:5173',
  MONGODB_URI: 'mongodb+srv://fixture:<db_password>@example.mongodb.net/?appName=Unit',
  MONGODB_PASSWORD: 'a@b:c/d#%$',
  MONGODB_DB: 'verdance_test',
};

test('parses port, selects database and encodes the password exactly once', () => {
  const config = readConfig(settings);
  assert.equal(config.port, 5000);
  assert.equal(config.dbName, 'verdance_test');
  assert.equal(config.uri, 'mongodb+srv://fixture:a%40b%3Ac%2Fd%23%25%24@example.mongodb.net/?appName=Unit');
});

test('rejects invalid port, broad origins and invalid database names', () => {
  for (const patch of [{ PORT: '0' }, { PORT: '65536' }, { CLIENT_ORIGIN: '*' },
    { CLIENT_ORIGIN: 'https://example.org/path' }, { MONGODB_DB: '' }]) {
    assert.throws(() => readConfig({ ...settings, ...patch }));
  }
});

test('rejects unresolved setup values and credentials inside the URI without printing them', () => {
  assert.throws(() => readConfig({ ...settings, MONGODB_PASSWORD: 'replace-locally' }));
  assert.throws(() => readConfig({ ...settings, MONGODB_URI: settings.MONGODB_URI.replace('<db_password>', 'fake-secret') }),
    error => !error.message.includes('fake-secret'));
});

test('disconnected state returns false before attempting a ping', async () => {
  assert.equal(await checkDatabase({ readyState: 0 }), false);
});

test('connected state requires a successful ping with a deadline', async () => {
  let args;
  const db = { command: async (...params) => { args = params; return { ok: 1 }; } };
  assert.equal(await checkDatabase({ readyState: 1, db }), true);
  assert.deepEqual(args, [{ ping: 1 }, { timeoutMS: 3000 }]);
});

test('failed or rejected ping returns false', async () => {
  for (const command of [async () => ({ ok: 0 }), async () => { throw new Error('down'); }]) {
    assert.equal(await checkDatabase({ readyState: 1, db: { command } }), false);
  }
});
