import { test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';

const clientOrigin = 'http://127.0.0.1:5173';
const appFor = databaseReady => createApp({ clientOrigin, databaseReady });

test('health is independent of the database and has security headers', async () => {
  await request(appFor(async () => false)).get('/api/health')
    .expect('X-Content-Type-Options', 'nosniff').expect('Cache-Control', 'no-store')
    .expect(200, { status: 'ok' });
});

test('allowed client sees ready response', async () => {
  await request(appFor(async () => true)).get('/api/ready').set('Origin', clientOrigin)
    .expect('Access-Control-Allow-Origin', clientOrigin).expect(200, { status: 'ready' });
});

test('unavailable database returns HTTP 503', async () => {
  await request(appFor(async () => false)).get('/api/ready')
    .expect(503, { status: 'unavailable' });
});

test('unapproved browser origin is refused', async () => {
  await request(appFor(async () => true)).get('/api/health')
    .set('Origin', 'https://other.example').expect(403, { error: 'Origin not allowed' });
});

test('unknown routes return safe JSON', async () => {
  await request(appFor(async () => true)).get('/api/unknown').expect(404, { error: 'Route not found' });
});

test('invalid or oversized JSON request is rejected', async () => {
  const app = appFor(async () => true);
  await request(app).post('/api/unknown').type('json').send('{').expect(400, { error: 'Invalid JSON' });
  await request(app).post('/api/unknown').send({ text: 'x'.repeat(33000) }).expect(413, { error: 'Body too large' });
});

test('unexpected internal errors are redacted', async () => {
  await request(appFor(async () => { throw new Error('hidden details'); })).get('/api/ready')
    .expect(500, { error: 'Internal server error' });
});
