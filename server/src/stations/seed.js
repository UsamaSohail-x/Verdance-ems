import mongoose from 'mongoose';
import { Station, insertStation } from './model.js';
import { Sensor } from '../sensors/model.js';
import { stations } from './seed-data.js';

export async function seedStations() {
  await Station.createCollection();
  await Sensor.createIndexes();
  return mongoose.connection.transaction(async session => {
    let inserted = 0;
    for (const { id, groups, ...fields } of stations) {
      if (await Station.exists({ _id: id }).session(session)) continue;
      await insertStation({ _id: id, ...fields }, groups, session);
      inserted++;
    }
    return inserted;
  });
}
