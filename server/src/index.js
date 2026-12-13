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
  config = readConfig(process.env);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

mongoose.set('bufferCommands', false);
const app = createApp({
  clientOrigin: config.clientOrigin,
  databaseReady: () => checkDatabase(mongoose.connection),
});
const server = createServer(app);
let stopping = false;
let retryTimer;

async function connect() {
  try {
    await mongoose.connect(config.uri, {
      dbName: config.dbName,
      serverSelectionTimeoutMS: 8000,
      connectTimeoutMS: 8000,
      maxPoolSize: 5,
    });
    if (stopping) await mongoose.disconnect();
  } catch {
    if (stopping) return;
    console.error('Database connection failed. Check credentials, Atlas network access and DNS. Retrying in 15s.');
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
  if (server.listening) await new Promise(resolve => server.close(resolve));
  try {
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
