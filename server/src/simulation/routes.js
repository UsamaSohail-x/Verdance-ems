import { Router } from 'express';
import { sessions } from '../auth/session.js';

export function readingRouter({ users, secret }, simulator) {
  const router = Router();
  router.get('/latest', sessions(users, secret).authenticate, (_req, res) => {
    const batch = simulator.latest();
    if (!batch) return res.status(503).json({ error: 'Waiting for a new simulated sample.' });
    res.json(batch);
  });
  return router;
}
