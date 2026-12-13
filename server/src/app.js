import { alertRouter } from './alerts/routes.js';
import { readingRouter } from './simulation/routes.js';
import { ruleRouter } from './rules/routes.js';
import { RuleDependencyError } from './rules/model.js';
import { sensorRouter } from './sensors/routes.js';
import { stationRouter } from './stations/routes.js';
import { authRouter } from './auth/routes.js';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';

export function createApp({ clientOrigin, databaseReady, auth, stations, sensors, rules, simulator, notifyAlerts = async () => {}, northflankProxy = false }) {
  const app = express();
  // Trust only the immediate reverse proxy on Northflank. Local traffic connects directly.
  if (northflankProxy) app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet());
  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  // An absent Origin is normal for non-browser clients. CORS is not authentication.
  app.use((req, res, next) => {
    const origin = req.get('Origin');
    if (origin && origin !== clientOrigin) {
      return res.status(403).json({ error: 'Origin not allowed' });
    }
    next();
  });
  app.use(cors({ origin: clientOrigin }));
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.get('/api/ready', async (_req, res) => {
    const ready = await databaseReady();
    res.status(ready ? 200 : 503).json({ status: ready ? 'ready' : 'unavailable' });
  });

  if (auth) {
    app.use('/api', (_req, res, next) => {
      if (auth.available && !auth.available()) {
        return res.status(503).json({ error: 'Account service unavailable. Try again shortly.' });
      }
      next();
    }, authRouter(auth));
    app.use('/api/alerts', alertRouter(auth, notifyAlerts));
    if (simulator) app.use('/api/readings', readingRouter(auth, simulator));
    if (rules) app.use('/api/alert-rules', ruleRouter(auth, rules));
    if (sensors) app.use('/api/sensors', sensorRouter(auth, sensors));
    if (stations) app.use('/api/stations', stationRouter(auth, stations));
  }

  app.use((_req, res) => res.status(404).json({ error: 'Route not found' }));
  app.use((error, _req, res, _next) => {
    if (error instanceof RuleDependencyError) return res.status(409).json({ error: error.message });
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
    if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Body too large' });
    res.status(500).json({ error: 'Internal server error' });
  });
  return app;
}
