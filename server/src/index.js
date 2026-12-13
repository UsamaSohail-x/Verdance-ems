import { Alert } from './alerts/model.js';
import { attachStream } from './stream.js';
import { prepareReadings, persistBatch } from './readings/store.js';
import { createSimulator, intervalMs } from './simulation/simulator.js';
import { mongoRules } from './rules/repository.js';
import { AlertRule } from './rules/model.js';
import { mongoSensors } from './sensors/repository.js';
import { Sensor } from './sensors/model.js';
import { mongoStations, Station, presentStation } from './stations/model.js';
import { mongoUsers, User } from './auth/users.js';
import { readJwtSecret } from './auth/session.js';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { readConfig } from './config.js';
import { checkDatabase } from './readiness.js';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });
let config;
try {
  config = { ...readConfig(process.env), secret: readJwtSecret(process.env), interval: intervalMs(process.env) };
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

mongoose.set('bufferCommands', false);
let indexesReady = false;
const auth = {
  users: mongoUsers,
  secret: config.secret,
  available: () => indexesReady && mongoose.connection.readyState === 1,
};
const simulator = createSimulator({
  interval: config.interval,
  persist: persistBatch,
  publish: batch => stream.publish(batch),
  loadStations: async () => (await mongoStations.list()).map(presentStation),
});
const app = createApp({
  northflankProxy: process.env.NODE_ENV === 'production' && Boolean(process.env.NF_PROJECT_ID),
  simulator,
  notifyAlerts: () => stream.alertsChanged(),
  stations: mongoStations,
  sensors: mongoSensors,
  rules: mongoRules,
  auth,
  clientOrigin: config.clientOrigin,
  databaseReady: () => indexesReady && checkDatabase(mongoose.connection),
});
const server = createServer(app);
const stream = attachStream(server, { auth, clientOrigin: config.clientOrigin, simulator });
let stopping = false;
let retryTimer;

async function connect() {
  try {
    await mongoose.connect(config.uri, {
      dbName: config.dbName,
      serverSelectionTimeoutMS: 8000,
      connectTimeoutMS: 8000,
      maxPoolSize: 5,
      autoIndex: false,
    });
    if (stopping) {
      await mongoose.disconnect();
      return;
    }
    // Do not accept registrations before MongoDB enforces unique emails.
    await User.createIndexes();
    await Sensor.createIndexes();
    await AlertRule.createIndexes();
    await Alert.createIndexes();
    await prepareReadings();
    if (await Station.exists({ groups: { $exists: true } })) {
      console.error('Legacy stations detected. Stop the API, run npm run migrate:sensors in server, then restart.');
      return;
    }
    if (stopping) return;
    indexesReady = true;
    simulator.start();
    console.log('Simulation interval (seconds):', config.interval / 1000);
    console.log('Account service ready. Station, sensor and rule APIs ready.');
  } catch {
    if (stopping) return;
    console.error('Connection or index setup failed. Check credentials, Atlas network access and DNS. Retrying in 15s.');
    retryTimer = setTimeout(connect, 15000);
  }
}

mongoose.connection.on('connected', () => console.log('MongoDB connected.'));
mongoose.connection.on('error', () => console.error('MongoDB connection error.'));
mongoose.connection.on('disconnected', () => {
  if (!stopping) console.warn('MongoDB disconnected.');
});

async function shutdown() {
  if (stopping) return;
  stopping = true;
  clearTimeout(retryTimer);
  const deadline = setTimeout(() => process.exit(1), 12000);
  deadline.unref();
  try {
    await simulator.stop();
    await stream.close();
    await mongoose.disconnect();
  } catch {
    console.error('Database shutdown failed.');
    process.exitCode = 1;
  }
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
server.on('error', () => {
  console.error('HTTP server could not start. Check PORT and available interfaces.');
  process.exitCode = 1;
  void shutdown();
});

const host = process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1';
server.listen(config.port, host, () => {
  console.log('Verdance HTTP server listening on port ' + config.port);
  void connect();
});
