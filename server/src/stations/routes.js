import { Router } from 'express';
import { sessions, requireRole } from '../auth/session.js';
import { administrator } from '../auth/users.js';
import { stationId, createStation, updateStation, presentStation } from './model.js';

export function stationRouter({ users, secret }, stations) {
  const router = Router();
  const manage = requireRole(administrator);
  const missing = res => res.status(404).json({ error: 'Station not found. Refresh the station list.' });
  const invalid = res => res.status(400).json({ error: 'Check the station details, coordinates and parameters.' });

  router.use(sessions(users, secret).authenticate);
  router.param('id', (req, res, next, id) => {
    if (!stationId.safeParse(id).success) return res.status(400).json({ error: 'Invalid station ID.' });
    next();
  });

  router.get('/', async (_req, res) => {
    res.json((await stations.list()).map(presentStation));
  });
  router.get('/:id', async (req, res) => {
    const record = await stations.get(req.params.id);
    if (!record) return missing(res);
    res.json(presentStation(record));
  });
  router.post('/', manage, async (req, res) => {
    const input = createStation.safeParse(req.body);
    if (!input.success) return invalid(res);
    try {
      const record = await stations.create(input.data);
      res.status(201).json(presentStation(record));
    } catch (error) {
      if (error.code === 11000) return res.status(409).json({ error: 'This station ID is already in use.' });
      throw error;
    }
  });
  router.patch('/:id', manage, async (req, res) => {
    const input = updateStation.safeParse(req.body);
    if (!input.success) return invalid(res);
    const record = await stations.update(req.params.id, input.data);
    if (!record) return missing(res);
    res.json(presentStation(record));
  });
  router.delete('/:id', manage, async (req, res) => {
    if (!await stations.remove(req.params.id)) return missing(res);
    res.status(204).end();
  });
  return router;
}
