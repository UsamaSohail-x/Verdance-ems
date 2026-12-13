import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { readConfig } from '../src/config.js';
import { migrateSensors } from '../src/sensors/migrate.js';
import { Sensor } from '../src/sensors/model.js';
import { Station } from '../src/stations/model.js';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });
try {
  const config = readConfig(process.env);
  if (config.dbName !== 'verdance_dev' || process.env.NODE_ENV === 'production') {
    console.error('Sensor migration is limited to verdance_dev outside production.');
    process.exitCode = 1;
  } else {
    await mongoose.connect(config.uri, {
      dbName: config.dbName, serverSelectionTimeoutMS: 8000, maxPoolSize: 3, autoIndex: false,
    });
    const result = await migrateSensors();
    console.log('Stations migrated:', result.migrated);
    console.log('Sensors inserted:', result.inserted);
    console.log('Total stations:', await Station.countDocuments());
    console.log('Total sensors:', await Sensor.countDocuments());
  }
} catch (error) {
  console.error(error.code === 11000
    ? 'Duplicate station and sensor type. Check existing records before retrying.'
    : 'Migration check failed. Verify Atlas access, database permissions and station groups. Safe to retry.');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
