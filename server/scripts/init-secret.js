import { randomBytes } from 'node:crypto';
import { readFileSync, appendFileSync } from 'node:fs';

const file = new URL('../.env', import.meta.url);
const content = readFileSync(file, 'utf8');
if (/^\s*(?:export\s+)?JWT_SECRET\s*=/m.test(content)) {
  console.log('JWT_SECRET already present. File unchanged.');
} else {
  appendFileSync(file, '\nJWT_SECRET=' + randomBytes(32).toString('hex') + '\n');
  console.log('Generated a private signing key in server/.env.');
}
