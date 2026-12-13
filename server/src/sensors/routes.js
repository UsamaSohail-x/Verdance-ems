import { Router } from 'express';
import { z } from 'zod';
import { requireRole, sessions } from '../auth/session.js';
import { administrator } from '../auth/users.js';
import { stationId } from '../stations/model.js';
import { groups, presentSensor, sensorFields, sensorId, updateSensor } from './model.js';

const createSensor = sensorFields.extend({ stationId, group: z.enum(groups) });
const filters = z.strictObject({ stationId: stationId.optional() });

export function sensorRouter({ users, secret }, sensors) {
  const router = Router();
  const manage = requireRole(administrator);
  const missing = res => res.status(404).json({ error: 'Sensor not found. Refresh the station list.' });
  const invalid = res => res.status(400).json({ error: 'Check the sensor details. Use a label of 2 to 60 characters.' });

  router.use(sessions(users, secret).authenticate);
  router.param('id', (_req, res, next, id) => {
    if (!sensorId.safeParse(id).success) return res.status(400).json({ error: 'Invalid sensor ID.' });
    next();
  });
  router.get('/', async (req, res) => {
    const query = filters.safeParse(req.query);
    if (!query.success) return res.status(400).json({ error: 'Invalid station filter.' });
    res.json((await sensors.list(query.data.stationId)).map(presentSensor));
  });
  router.get('/:id', async (req, res) => {
    const sensor = await sensors.get(req.params.id);
    if (!sensor) return missing(res);
    res.json(presentSensor(sensor));
  });
  router.post('/', manage, async (req, res) => {
    const input = createSensor.safeParse(req.body);
    if (!input.success) return invalid(res);
    try {
      const sensor = await sensors.create(input.data);
      if (!sensor) return res.status(404).json({ error: 'Station not found. Refresh the station list.' });
      res.status(201).json(presentSensor(sensor));
    } catch (error) {
      if (error.code === 11000) return res.status(409).json({ error: 'This station already has that sensor type.' });
      throw error;
    }
  });
  router.patch('/:id', manage, async (req, res) => {
    const input = updateSensor.safeParse(req.body);
    if (!input.success) return invalid(res);
    const sensor = await sensors.update(req.params.id, input.data);
    if (!sensor) return missing(res);
    res.json(presentSensor(sensor));
  });
  router.delete('/:id', manage, async (req, res) => {
    if (!await sensors.remove(req.params.id)) return missing(res);
    res.status(204).end();
  });
  return router;
}
