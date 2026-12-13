import mongoose from 'mongoose';
import { operatorConfig } from './operator-config.js';
import { seedStations } from '../src/stations/seed.js';
import { Station } from '../src/stations/model.js';
import { Sensor } from '../src/sensors/model.js';

try {
  const target = process.argv[2];
  if (target !== undefined && target !== '--demo') throw new Error('Invalid target.');
  const config = operatorConfig(target === '--demo');
  console.log('Target database:', config.dbName);
  await mongoose.connect(config.uri, {
    dbName: config.dbName, serverSelectionTimeoutMS: 8000, maxPoolSize: 2, autoIndex: false,
  });
  console.log('Inserted stations:', await seedStations());
  console.log('Total stations:', await Station.countDocuments());
  console.log('Total sensors:', await Sensor.countDocuments());
} catch {
  console.error('Station setup failed. Check the development settings, Atlas access and database permissions. Safe to retry.');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
