import { Router } from 'express';
import { sessions, requireRole } from '../auth/session.js';
import { administrator } from '../auth/users.js';
import { Alert, publicAlert } from './model.js';

export function alertRouter({ users, secret }, notify) {
  const router = Router();
  router.use(sessions(users, secret).authenticate);
  router.get('/', async (_req, res) => {
    const [active, history] = await Promise.all([
      Alert.find({ open: true }).sort({ openedAt: -1 }).lean(),
      Alert.find({ open: false }).sort({ openedAt: -1 }).limit(200).lean(),
    ]);
    const unique = new Map([...active, ...history].map(row => [String(row._id), row]));
    res.json([...unique.values()].map(publicAlert));
  });

  router.patch('/:id/acknowledge', requireRole(administrator), async (req, res) => {
    const { id } = req.params;
    if (!/^[a-f0-9]{24}$/i.test(id) || Object.keys(req.body ?? {}).length) {
      return res.status(400).json({ error: 'Invalid acknowledgement.' });
    }
    const saved = await Alert.findOneAndUpdate(
      { _id: id, open: true, acknowledgedAt: null },
      { $set: { acknowledgedAt: new Date(), acknowledgedBy: req.user._id } },
      { returnDocument: 'after' },
    ).lean();
    if (!saved) return res.status(409).json({ error: 'This alert is no longer awaiting acknowledgement.' });
    res.json(publicAlert(saved));
    // A missed signal is recovered by fetching the log on reconnection.
    void notify().catch(() => console.warn('Alert notification unavailable.'));
  });
  return router;
}
