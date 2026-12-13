import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { io } from 'socket.io-client';
import { sessions } from '../server/src/auth/session.js';
import { attachStream } from '../server/src/stream.js';
import { createSimulator } from '../server/src/simulation/simulator.js';
import { connectReadings } from '../src/services/readingStream.js';

const jwt = createRequire(new URL('../server/package.json', import.meta.url))('jsonwebtoken');
const clientOrigin = 'http://127.0.0.1:5173';
const secret = randomBytes(32).toString('hex');
const wait = (socket, event) => once(socket, event, { signal: AbortSignal.timeout(5000) });
const station = {
  id: 'VD-AQ-101', status: 'active', installed: '2023-01-01',
  sensors: [{ id: 'a'.repeat(24), stationId: 'VD-AQ-101', enabled: true, group: 'air' }],
};

async function setup(t) {
  const users = new Map();
  const auth = { users: { byId: async id => users.get(id) }, secret };
  function account() {
    const user = { _id: randomBytes(12).toString('hex'), role: 'Public Viewer', authVersion: 0 };
    users.set(user._id, user);
    return { user, token: sessions(auth.users, secret).issue(user).token };
  }
  const server = createServer();
  let time = Date.now();
  let fail = false;
  const simulator = createSimulator({
    interval: 30000, now: () => time, warn: () => {},
    loadStations: async () => [station],
    persist: async batch => {
      if (fail) throw new Error('Test storage failure');
      return batch;
    },
    publish: batch => stream.publish(batch),
  });
  const stream = attachStream(server, { clientOrigin, auth, simulator });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port;
  const close = [];
  t.after(async () => {
    close.forEach(stop => stop());
    await simulator.stop();
    await stream.close();
  });
  function client(token, origin = clientOrigin) {
    const socket = io(url, { transports: ['websocket'], auth: { token },
      extraHeaders: { Origin: origin }, forceNew: true, reconnection: false, autoConnect: false });
    close.push(() => socket.disconnect());
    return socket;
  }
  return {
    url, client, account, close,
    tick: async (reject = false) => { time += 30000; fail = reject; await simulator.tick(); },
  };
}

test('two authenticated clients receive the same batch over WebSocket and no batch on failed storage', async t => {
  const { client, account, tick } = await setup(t);
  const clients = [client(account().token), client(account().token)];
  const ready = clients.map(socket => wait(socket, 'readings:unavailable'));
  clients.forEach(socket => socket.connect());
  await Promise.all(ready);
  for (const socket of clients) assert.equal(socket.io.engine.transport.name, 'websocket');
  const incoming = clients.map(socket => wait(socket, 'readings:batch'));
  await tick();
  const [[a], [b]] = await Promise.all(incoming);
  assert.deepEqual(a, b);
  assert.equal(a.readings.length, 1);
  assert.equal(a.simulated, true);
  let unexpected = false;
  clients[0].on('readings:batch', () => { unexpected = true; });
  const failed = wait(clients[0], 'readings:unavailable');
  await tick(true);
  await failed;
  assert.equal(unexpected, false);
});

test('deny missing or malformed credentials and an incorrect browser origin', async t => {
  const { client, account } = await setup(t);
  for (const socket of [client(undefined), client('bad'), client(account().token, 'http://example.invalid')]) {
    const rejected = wait(socket, 'connect_error');
    socket.connect();
    await rejected;
    assert.equal(socket.connected, false);
  }
});

test('an existing connection loses access after account revocation', async t => {
  const { client, account, tick } = await setup(t);
  const { token, user } = account();
  const socket = client(token);
  const ready = wait(socket, 'connect');
  socket.connect();
  await ready;
  user.authVersion++;
  const expired = wait(socket, 'session:expired');
  const disconnected = wait(socket, 'disconnect');
  await tick();
  await Promise.all([expired, disconnected]);
  assert.equal(socket.connected, false);
});

test('a short-lived token is disconnected at expiry without waiting for a sample', async t => {
  const { client, account } = await setup(t);
  const { user } = account();
  const token = jwt.sign({ version: 0 }, secret, { subject: user._id, issuer: 'verdance-api',
    audience: 'verdance-client', algorithm: 'HS256', expiresIn: 3 });
  const socket = client(token);
  const expired = wait(socket, 'session:expired');
  const ready = wait(socket, 'connect');
  socket.connect();
  await ready;
  await expired;
});

test('frontend client reconnects and receives the latest stored sample after transport loss', async t => {
  const { url, close, account, tick } = await setup(t);
  await tick();
  const statuses = [];
  const received = [];
  let socket;
  const stop = connectReadings(url, account().token, {
    onStatus: status => statuses.push(status),
    onBatch: batch => received.push(batch),
    onExpired: () => assert.fail('unexpected expiry'),
  }, (origin, opts) => {
    socket = io(origin, { ...opts, extraHeaders: { Origin: clientOrigin }, forceNew: true,
      reconnectionDelay: 200, randomizationFactor: 0 });
    return socket;
  });
  close.push(stop);
  await wait(socket, 'readings:batch');
  const oldId = socket.id;
  const replay = wait(socket, 'readings:batch');
  socket.io.engine.close();
  await tick();
  await replay;
  assert.ok(statuses.includes('reconnecting'));
  assert.notEqual(socket.id, oldId);
  assert.ok(received[1].sampledAt > received[0].sampledAt);
  stop();
  assert.equal(socket.connected, false);
});
