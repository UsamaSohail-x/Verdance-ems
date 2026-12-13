import { historyQuery, queryHistory } from '../readings/history.js';
import { Sensor } from '../sensors/model.js';
import { metrics } from './metrics.js';
import { Router } from 'express';
import { sessions } from '../auth/session.js';

export function readingRouter({ users, secret }, simulator) {
  const router = Router();
  router.use(sessions(users, secret).authenticate);
  router.get('/history', async (req, res) => {
    const parsed = historyQuery.safeParse(req.query);
    if (!parsed.success) return res.status(400).json({
      error: 'Check the sensor, metric and UTC dates. Select up to 7 days hourly or 90 days daily.',
    });
    const { sensorId, metric } = parsed.data;
    const sensor = await Sensor.findById(sensorId).select('group').lean();
    if (!sensor) return res.status(404).json({ error: 'Sensor not found.' });
    if (!Object.hasOwn(metrics[sensor.group], metric)) {
      return res.status(400).json({ error: 'This metric does not belong to the selected sensor.' });
    }
    res.json(await queryHistory(parsed.data));
  });
  router.get('/latest', (_req, res) => {
    const batch = simulator.latest();
    if (!batch) return res.status(503).json({ error: 'Waiting for a new simulated sample.' });
    res.json(batch);
  });
  return router;
}
