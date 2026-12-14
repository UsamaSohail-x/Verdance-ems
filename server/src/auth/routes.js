import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { randomBytes } from 'node:crypto';
import { sessions, requireRole } from './session.js';
import { administrator, viewer, publicProfile } from './users.js';

const name = z.string().trim().min(2).max(80);
const email = z.string().trim().toLowerCase().max(254).email();
const organisation = z.string().trim().max(100);
const password = z.string().min(1).max(72)
  .refine(text => Buffer.byteLength(text, 'utf8') <= 72 && !text.includes('\0'));
const registration = z.strictObject({
  name, email, organisation: organisation.optional(),
  password: password.refine(text => Array.from(text).length >= 15),
});
const login = z.strictObject({ email, password });
const profile = z.strictObject({
  name, organisation, bio: z.string().trim().max(280),
  phone: z.string().trim().max(30).regex(/^(?:[+\d][\d\s()-]{6,})?$/),
}).partial().refine(data => Object.keys(data).length > 0);

function validate(schema, error) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) return res.status(400).json({ error });
    req.input = result.data;
    next();
  };
}

export function authRouter({ users, secret, cost = 12 }) {
  const router = Router();
  const { issue, authenticate } = sessions(users, secret);
  const fallbackHash = bcrypt.hash(randomBytes(32).toString('hex'), cost);
  const limits = {
    windowMs: 15 * 60 * 1000, limit: 15, standardHeaders: 'draft-7',
    legacyHeaders: false,
  };
  const registrationLimit = rateLimit({
    ...limits,
    message: { error: 'Too many registration attempts. Try again in 15 minutes.' },
  });
  const loginLimit = rateLimit({
    ...limits, skipSuccessfulRequests: true,
    message: { error: 'Too many failed attempts. Try again in 15 minutes.' },
  });

  router.post('/auth/register', registrationLimit, validate(registration,
    'Check your name, email and organisation. Use at least 15 characters and at most 72 UTF-8 bytes for your password.'),
  async (req, res) => {
    const { name, email, password, organisation } = req.input;
    const passwordHash = await bcrypt.hash(password, cost);
    try {
      const user = await users.create({ name, email, organisation, passwordHash, role: viewer });
      res.status(201).json(issue(user));
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({ error: 'Unable to create this account. Try signing in.' });
      }
      throw error;
    }
  });

  router.post('/auth/login', loginLimit, validate(login, 'Check your email address and password.'),
    async (req, res) => {
      const user = await users.credentials(req.input.email);
      const matches = await bcrypt.compare(req.input.password, user?.passwordHash ?? await fallbackHash);
      if (!user || !matches) return res.status(401).json({ error: 'Incorrect email or password.' });
      res.json(issue(user));
    });

  router.get('/me', authenticate, (req, res) => res.json(publicProfile(req.user)));
  router.patch('/me', authenticate, validate(profile, 'Check your name, phone, organisation and notes.'),
    async (req, res) => {
      const updated = await users.update(req.user, req.input);
      if (!updated) return res.status(401).json({ error: 'Sign in again to continue.' });
      res.json(publicProfile(updated));
    });
  router.post('/auth/logout', authenticate, async (req, res) => {
    await users.revoke(req.user);
    res.sendStatus(204);
  });
  router.get('/admin/account-count', authenticate, requireRole(administrator), async (_req, res) => {
    res.json({ count: await users.count() });
  });
  return router;
}
