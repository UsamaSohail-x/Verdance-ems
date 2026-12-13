import mongoose from 'mongoose';
import { z } from 'zod';

const groups = ['air', 'climate', 'water', 'noise'];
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
export const updateStation = editable.partial().refine(fields => Object.keys(fields).length > 0);

// Use the existing station code as MongoDB's unique, immutable primary key.
const schema = new mongoose.Schema({
  _id: { type: String, required: true, match: pattern },
  name: { type: String, required: true, maxlength: 100, minlength: 3 },
  area: { type: String, required: true, maxlength: 100 },
  setting: { type: String, required: true, maxlength: 180 },
  lat: { type: Number, min: -90, max: 90, required: true },
  lng: { type: Number, min: -180, max: 180, required: true },
  groups: {
    type: [{ type: String, enum: groups }], required: true,
    validate: values => values.length > 0 && new Set(values).size === values.length,
  },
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
  const { _id, name, area, setting, lat, lng, groups, status, installed,
    image, imageAlt, note, offlineDays, profile } = record;
  return { id: _id, name, area, setting, lat, lng, groups, status, installed,
    image, imageAlt, note, offlineDays, profile };
}

export const mongoStations = {
  list: () => Station.find().sort({ createdAt: 1, _id: 1 }).lean(),
  get: id => Station.findById(id).lean(),
  create: ({ id, ...data }) => Station.create({
    _id: id, ...data, installed: new Date().toISOString().slice(0, 10),
    image: data.groups.includes('water') ? '/images/st-lake.jpg' : '/images/st-park.jpg',
    imageAlt: 'Representative photo of the monitoring area',
  }),
  update(id, data) {
    const changes = { $set: data };
    if (data.status === 'active') changes.$unset = { note: 1, offlineDays: 1 };
    return Station.findByIdAndUpdate(id, changes, { returnDocument: 'after', runValidators: true }).lean();
  },
  remove: id => Station.findByIdAndDelete(id).lean(),
};
