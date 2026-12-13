import mongoose from 'mongoose';
import { Sensor } from '../sensors/model.js';
import { AlertRule, validThreshold } from './model.js';

export const mongoRules = {
  list: () => AlertRule.find().sort({ _id: -1 }).lean(),
  get: id => AlertRule.findById(id).lean(),
  create: (data, userId) => mongoose.connection.transaction(async session => {
    const sensor = await Sensor.findById(data.sensorId).session(session).lean();
    if (!sensor) return null;
    if (!validThreshold(sensor.group, data.metric, data.threshold)) return false;
    // A concurrent sensor deletion must conflict with this write.
    await Sensor.updateOne({ _id: data.sensorId }, { $inc: { __v: 1 } }, { session, timestamps: false });
    return new AlertRule({ ...data, createdBy: userId }).save({ session });
  }),
  async update(id, fields) {
    if (fields.threshold !== undefined) {
      const rule = await AlertRule.findById(id).lean();
      if (!rule) return null;
      const sensor = await Sensor.findById(rule.sensorId).lean();
      if (!sensor || !validThreshold(sensor.group, rule.metric, fields.threshold)) return false;
    }
    return AlertRule.findByIdAndUpdate(id, { $set: fields }, { returnDocument: 'after', runValidators: true }).lean();
  },
  remove: id => AlertRule.findByIdAndDelete(id).lean(),
};
