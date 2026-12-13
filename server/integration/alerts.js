// Disposable local MongoDB replica set. Never loads the development .env.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import mongoose from 'mongoose';
import { io } from 'socket.io-client';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { sessions } from '../src/auth/session.js';
import { administrator, viewer } from '../src/auth/users.js';
import { Alert } from '../src/alerts/model.js';
import { AlertRule } from '../src/rules/model.js';
import { persistBatch, prepareReadings } from '../src/readings/store.js';
import { attachStream } from '../src/stream.js';

const port = Number(process.env.TEST_MONGO_PORT);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Set local TEST_MONGO_PORT.');
const db = 'verdance_alert_test_' + randomBytes(8).toString('hex');
const admin = { _id: randomBytes(12).toString('hex'), role: administrator, authVersion: 0 };
const guest = { _id: randomBytes(12).toString('hex'), role: viewer, authVersion: 0 };
const auth = { users: { byId: async id => [admin, guest].find(u => u._id === id) },
  secret: randomBytes(32).toString('hex'), cost: 4 };
const token = user => sessions(auth.users, auth.secret).issue(user).token;
const clientOrigin = 'http://127.0.0.1:5173';
const simulator = { latest: () => null };
const app = createApp({ auth, clientOrigin, simulator, notifyAlerts: () => stream.alertsChanged() });
const server = createServer(app);
const stream = attachStream(server, { auth, clientOrigin, simulator });
const api = request(server);
const sockets = [];
const wait = (socket, event) => once(socket, event, { signal: AbortSignal.timeout(5000) });
const signal = () => Promise.all(sockets.map(socket => wait(socket, 'alerts:changed')));
try {
  await mongoose.connect('mongodb://127.0.0.1:' + port + '/' + db, { autoIndex: false, serverSelectionTimeoutMS: 4000 });
  await prepareReadings();
  await Alert.createIndexes();
  await AlertRule.createIndexes();
  const sensorId = randomBytes(12).toString('hex');
  const rule = await AlertRule.create({ sensorId, metric: 'humidity', operator: 'gt',
    threshold: 70, severity: 'warning', enabled: true, createdBy: admin._id });
  const start = Math.floor(Date.now() / 30000) * 30000 - 180000;
  const batch = (index, humidity) => ({ simulated: true, sampledAt: new Date(start + index * 30000).toISOString(),
    intervalMs: 30000, rejected: 0, readings: [{ sensorId, stationId: 'VD-CL-105', group: 'climate', values: { temp: 18, humidity } }] });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  for (const user of [admin, guest]) {
    const socket = io('http://127.0.0.1:' + server.address().port, {
      transports: ['websocket'], auth: { token: token(user) }, extraHeaders: { Origin: clientOrigin },
      forceNew: true, reconnection: false, autoConnect: false,
    });
    sockets.push(socket);
    const connected = wait(socket, 'connect');
    socket.connect();
    await connected;
  }
  const opened = signal();
  await stream.publish(await persistBatch(batch(0, 75)));
  await opened;
  await persistBatch(batch(0, 75));
  await persistBatch(batch(1, 81));
  assert.equal(await Alert.countDocuments(), 1);
  await api.get('/api/alerts').expect(401);
  const get = () => api.get('/api/alerts').auth(token(guest), { type: 'bearer' }).expect(200);
  const alert = (await get()).body[0];
  assert.equal(alert.value, 75);
  const ack = user => api.patch('/api/alerts/' + alert.id + '/acknowledge').auth(token(user), { type: 'bearer' });
  await ack(guest).expect(403);
  const acknowledged = signal();
  await ack(admin).expect(200);
  await acknowledged;
  await ack(admin).expect(409);
  await persistBatch(batch(2, 84));
  const after = (await get()).body;
  assert.equal(after.length, 1);
  assert.ok(after[0].acknowledgedAt);
  assert.equal(after[0].acknowledgedBy, undefined);
  assert.equal(String((await Alert.findById(alert.id)).acknowledgedBy), admin._id);
  await persistBatch(batch(3, 70));
  assert.equal((await get()).body[0].reason, 'recovered');
  await persistBatch(batch(4, 80));
  assert.equal(await Alert.countDocuments(), 2);
  await AlertRule.deleteOne({ _id: rule._id });
  await persistBatch(batch(5, 80));
  assert.equal(await Alert.countDocuments({ open: true }), 0);
  console.log('PASS: two WebSocket clients, duplicate suppression, acknowledgement permissions, recovery and re-trigger.');
} finally {
  sockets.forEach(socket => socket.disconnect());
  await stream.close();
  if (mongoose.connection.name === db && mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
