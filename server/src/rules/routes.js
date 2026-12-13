import { Router } from 'express';
import { requireRole, sessions } from '../auth/session.js';
import { administrator } from '../auth/users.js';
import { createRule, metrics, patchRule, publicRule, ruleId } from './model.js';

export function ruleRouter({ users, secret }, rules) {
  const router = Router();
  const manage = requireRole(administrator);
  const missing = res => res.status(404).json({ error: 'Rule not found. Refresh the rule list.' });
  const invalid = res => res.status(400).json({ error: 'Check the selected metric, threshold and rule fields.' });
  router.use(sessions(users, secret).authenticate);
  router.param('id', (_req, res, next, id) => {
    if (!ruleId.safeParse(id).success) return res.status(400).json({ error: 'Invalid rule ID.' });
    next();
  });

  router.get('/', async (_req, res) => {
    res.json({ rules: (await rules.list()).map(publicRule), metrics });
  });
  router.get('/:id', async (req, res) => {
    const rule = await rules.get(req.params.id);
    if (!rule) return missing(res);
    res.json(publicRule(rule));
  });
  router.post('/', manage, async (req, res) => {
    const input = createRule.safeParse(req.body);
    if (!input.success) return invalid(res);
    const rule = await rules.create(input.data, req.user._id);
    if (rule === false) return invalid(res);
    if (!rule) return res.status(404).json({ error: 'Sensor not found. Refresh the station list.' });
    res.status(201).json(publicRule(rule));
  });
  router.patch('/:id', manage, async (req, res) => {
    const input = patchRule.safeParse(req.body);
    if (!input.success) return invalid(res);
    const rule = await rules.update(req.params.id, input.data);
    if (rule === false) return invalid(res);
    if (!rule) return missing(res);
    res.json(publicRule(rule));
  });
  router.delete('/:id', manage, async (req, res) => {
    if (!await rules.remove(req.params.id)) return missing(res);
    res.status(204).end();
  });
  router.use((error, _req, res, next) => {
    if (error.code === 11000) return res.status(409).json({ error: 'That sensor already has this condition. Edit the existing rule.' });
    next(error);
  });
  return router;
}
