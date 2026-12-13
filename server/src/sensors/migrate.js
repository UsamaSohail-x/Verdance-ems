import mongoose from 'mongoose';
import { Station } from '../stations/model.js';
import { initialSensors, Sensor } from './model.js';

// Only Step 19 stations still have a stored groups field. A migrated station
// with zero sensors is intentional and must stay empty on subsequent runs.
export async function migrateSensors() {
  await Sensor.createIndexes();
  return mongoose.connection.transaction(async session => {
    const legacy = await Station.find({ groups: { $exists: true } }).session(session).lean();
    let inserted = 0;
    for (const station of legacy) {
      const rows = initialSensors(station._id, station.groups);
      if (!rows.length) throw new Error('Empty legacy group list');
      await Sensor.insertMany(rows, { session });
      await Station.updateOne({ _id: station._id }, { $unset: { groups: 1 } }, { session });
      inserted += rows.length;
    }
    return { migrated: legacy.length, inserted };
  });
}
