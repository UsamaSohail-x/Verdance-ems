import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { publicProfile } from './users.js';

const issuer = 'verdance-api';
const audience = 'verdance-client';
const lifetime = 15 * 60;
export function readJwtSecret(env) {
  if (!/^[a-f0-9]{64}$/i.test(env.JWT_SECRET ?? '')) {
    throw new Error('Set JWT_SECRET using npm run init:secret in the server folder.');
  }
  return env.JWT_SECRET;
}

export function sessions(users, secret) {
  function issue(user) {
    const token = jwt.sign({ version: user.authVersion }, secret, {
      subject: String(user._id), algorithm: 'HS256', issuer, audience,
      expiresIn: lifetime, jwtid: randomUUID(),
    });
    return { token, expiresAt: jwt.decode(token).exp * 1000, user: publicProfile(user) };
  }

  async function authenticate(req, res, next) {
    const token = req.get('authorization')?.match(/^Bearer ([^ ]+)$/i)?.[1];
    const deny = () => res.status(401).json({ error: 'Sign in again to continue.' });
    if (!token) return deny();
    let claims;
    try {
      claims = jwt.verify(token, secret, {
        algorithms: ['HS256'], issuer, audience, maxAge: lifetime,
      });
    } catch {
      return deny();
    }
    if (!/^[a-f0-9]{24}$/i.test(claims.sub) || !Number.isInteger(claims.exp)) return deny();
    // Roles and revocation always come from the current server record.
    const user = await users.byId(claims.sub);
    if (!user || user.authVersion !== claims.version) return deny();
    req.user = user;
    next();
  }
  return { issue, authenticate };
}

export function requireRole(...allowed) {
  return (req, res, next) => {
    if (!allowed.includes(req.user?.role)) return res.status(403).json({ error: 'Access denied.' });
    next();
  };
}
