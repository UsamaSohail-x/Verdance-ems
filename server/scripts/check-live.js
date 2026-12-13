import dotenv from 'dotenv';
import { readConfig } from '../src/config.js';

dotenv.config({ quiet: true });
const { port, clientOrigin } = readConfig(process.env);
const base = 'http://127.0.0.1:' + port + '/api/';
for (const [path, expected] of [['health', 'ok'], ['ready', 'ready']]) {
  try {
    const response = await fetch(base + path, {
      headers: { Origin: clientOrigin },
      signal: AbortSignal.timeout(6000),
    });
    const allowed = response.headers.get('access-control-allow-origin') === clientOrigin;
    const result = await response.json();
    const passed = allowed && response.status === 200 && result.status === expected;
    console.log(path, response.status, passed ? 'PASS' : 'FAIL');
    if (!passed) process.exitCode = 1;
  } catch {
    console.error(path + ' failed. Check that the local API is running.');
    process.exitCode = 1;
  }
}
