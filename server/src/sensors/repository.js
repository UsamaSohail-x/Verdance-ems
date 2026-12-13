import { checkRuleDependencies } from '../rules/model.js';
import mongoose from 'mongoose';
import { Station } from '../stations/model.js';
import { Sensor } from './model.js';

export const mongoSensors = {
  list: stationId => Sensor.find(stationId ? { stationId } : {}).sort({ _id: 1 }).lean(),
  get: id => Sensor.findById(id).lean(),
  create: data => mongoose.connection.transaction(async session => {
    // Write the parent in the same transaction so concurrent station removal
    // cannot leave an orphan sensor behind.
    const parent = await Station.updateOne({ _id: data.stationId }, { $inc: { __v: 1 } }, { session });
    if (!parent.matchedCount) return null;
    return new Sensor(data).save({ session });
  }),
  update: (id, fields) => Sensor.findByIdAndUpdate(id, { $set: fields },
    { returnDocument: 'after', runValidators: true }).lean(),
  remove: id => mongoose.connection.transaction(async session => {
    await checkRuleDependencies([id], session);
    return Sensor.findByIdAndDelete(id, { session }).lean();
  }),
};
