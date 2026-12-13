import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { readConfig } from '../src/config.js';
import { seedStations } from '../src/stations/seed.js';
import { Station } from '../src/stations/model.js';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });
try {
  const config = readConfig(process.env);
  if (config.dbName !== 'verdance_dev' || process.env.NODE_ENV === 'production') {
    console.error('Station seeding is limited to verdance_dev outside production.');
    process.exitCode = 1;
  } else {
    await mongoose.connect(config.uri, {
      dbName: config.dbName, serverSelectionTimeoutMS: 8000, maxPoolSize: 2, autoIndex: false,
    });
    console.log('Inserted stations:', await seedStations());
    console.log('Total stations:', await Station.countDocuments());
  }
} catch {
  console.error('Station setup failed. Check the development settings, Atlas access and database permissions. Safe to retry.');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
