import { readFileSync } from 'node:fs';
import dotenv from 'dotenv';
import { readConfig } from '../src/config.js';

// Operator commands run locally. Never mix credentials from the two databases.
export function operatorConfig(demo, env = process.env, read = readFileSync) {
  if (env.NODE_ENV === 'production' || env.NF_PROJECT_ID) {
    throw new Error('Run operator commands locally only.');
  }
  const file = new URL(demo ? '../.env.demo' : '../.env', import.meta.url);
  const values = dotenv.parse(read(file));
  const settings = demo ? values : { ...values, ...env };
  const expected = demo ? 'verdance_demo' : 'verdance_dev';
  if (settings?.NODE_ENV === 'production' || settings?.MONGODB_DB !== expected) {
    throw new Error('Wrong database or environment for this command.');
  }
  return readConfig({ CLIENT_ORIGIN: 'http://127.0.0.1:5173', ...settings });
}
