import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { MongoMemoryReplSet } from 'mongodb-memory-server-core';

// The simulator saves batches and alerts in a transaction, which needs a replica set.
// Only the isolated loopback port is passed to the existing test scripts.
const db = await MongoMemoryReplSet.create({
  binary: { version: '8.0.17' },
  replSet: { count: 1, ip: '127.0.0.1' },
});
try {
  const port = new URL(db.getUri()).port;
  for (const suite of ['mongo', 'rules', 'history', 'alerts', 'reports']) {
    console.log('Running MongoDB integration suite:', suite);
    const script = fileURLToPath(new URL('../integration/' + suite + '.js', import.meta.url));
    const child = spawn(process.execPath, [script], {
      env: { ...process.env, TEST_MONGO_PORT: port },
      stdio: 'inherit',
      timeout: 90000,
    });
    const [code, signal] = await once(child, 'close');
    if (code !== 0) throw new Error(suite + ' failed with ' + (signal || code));
  }
} finally {
  await db.stop();
}
