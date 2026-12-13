import { checkRuleDependencies } from '../rules/model.js';
import mongoose from 'mongoose';
import { z } from 'zod';

import { groups, initialSensors, Sensor, presentSensor } from '../sensors/model.js';

const statuses = ['active', 'maintenance', 'offline'];
const pattern = /^[A-Z]{2}-[A-Z]{2}-\d{3}$/;
export const stationId = z.string().regex(pattern);
const editable = z.strictObject({
  name: z.string().trim().min(3).max(100),
  area: z.string().trim().min(1).max(100),
  setting: z.string().trim().min(1).max(180),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  groups: z.array(z.enum(groups)).min(1).max(groups.length)
    .refine(values => new Set(values).size === values.length),
  status: z.enum(statuses),
});
export const createStation = editable.extend({ id: stationId });
export const updateStation = editable.omit({ groups: true }).partial().refine(fields => Object.keys(fields).length > 0);

// Use the existing station code as MongoDB's unique, immutable primary key.
const schema = new mongoose.Schema({
  _id: { type: String, required: true, match: pattern },
  name: { type: String, required: true, maxlength: 100, minlength: 3 },
  area: { type: String, required: true, maxlength: 100 },
  setting: { type: String, required: true, maxlength: 180 },
  lat: { type: Number, min: -90, max: 90, required: true },
  lng: { type: Number, min: -180, max: 180, required: true },
  // Legacy field only. New stations derive monitored groups from sensors.
  groups: { type: [String], enum: groups, default: undefined },
  status: { type: String, enum: statuses, required: true },
  installed: { type: String, required: true },
  image: { type: String, required: true },
  imageAlt: { type: String, required: true },
  note: String,
  offlineDays: Number,
  profile: {
    pm25: Number, no2: Number, noise: Number, heat: Number, peaky: Boolean,
    sat: Number, turb: Number, tds: Number, ph: Number,
  },
}, { timestamps: true, collection: 'monitoringstations' });

export const Station = mongoose.model('MonitoringStation', schema);

export function presentStation(record) {
  const { _id, name, area, setting, lat, lng, status, installed,
    image, imageAlt, note, offlineDays, profile } = record;
  const sensors = record.sensors.map(presentSensor);
  const groups = sensors.filter(sensor => sensor.enabled).map(sensor => sensor.group);
  return { id: _id, name, area, setting, lat, lng, groups, sensors, status, installed,
    image, imageAlt, note, offlineDays, profile };
}

// One query returns the network and its sensors, including paused sensors.
function joinedStations(filter) {
  return Station.aggregate([
    { $match: filter },
    { $sort: { createdAt: 1, _id: 1 } },
    { $lookup: {
      from: Sensor.collection.name, localField: '_id', foreignField: 'stationId',
      pipeline: [{ $sort: { _id: 1 } }], as: 'sensors',
    } },
  ]);
}

export async function insertStation(fields, selected, session) {
  const record = await new Station(fields).save({ session });
  const sensors = await Sensor.insertMany(initialSensors(record._id, selected), { session });
  return { ...record.toObject(), sensors };
}

export const mongoStations = {
  list: () => joinedStations({}),
  get: async id => (await joinedStations({ _id: id }))[0],
  create: ({ id, groups, ...data }) => mongoose.connection.transaction(session => insertStation({
    _id: id, ...data, installed: new Date().toISOString().slice(0, 10),
    image: groups.includes('water') ? '/images/st-lake.jpg' : '/images/st-park.jpg',
    imageAlt: 'Representative photo of the monitoring area',
  }, groups, session)),
  async update(id, data) {
    const changes = { $set: data };
    if (data.status === 'active') changes.$unset = { note: 1, offlineDays: 1 };
    const result = await Station.updateOne({ _id: id }, changes, { runValidators: true });
    return result.matchedCount ? mongoStations.get(id) : null;
  },
  remove: id => mongoose.connection.transaction(async session => {
    const station = await Station.findByIdAndDelete(id, { session }).lean();
    if (station) {
      const ids = await Sensor.distinct('_id', { stationId: id }).session(session);
      await checkRuleDependencies(ids, session);
      await Sensor.deleteMany({ stationId: id }, { session });
    }
    return station;
  }),
};
