import mongoose from 'mongoose';
import { z } from 'zod';

export const groupNames = {
  air: 'Air quality', climate: 'Temperature & humidity', noise: 'Noise', water: 'Water quality',
};
export const groups = Object.keys(groupNames);
const label = z.string().trim().min(2).max(60);
export const sensorId = z.string().regex(/^[a-f0-9]{24}$/);
export const sensorFields = z.strictObject({ label, enabled: z.boolean() });
export const updateSensor = sensorFields.partial().refine(input => Object.keys(input).length > 0);

const schema = new mongoose.Schema({
  stationId: { type: String, required: true, immutable: true },
  group: { type: String, enum: groups, required: true, immutable: true },
  label: { type: String, trim: true, minlength: 2, maxlength: 60, required: true },
  enabled: { type: Boolean, required: true, default: true },
}, { timestamps: true });
schema.index({ stationId: 1, group: 1 }, { unique: true });
export const Sensor = mongoose.model('Sensor', schema);

export function initialSensors(stationId, selected) {
  return selected.map(group => ({ stationId, group, label: groupNames[group], enabled: true }));
}

export function presentSensor({ _id, stationId, group, label, enabled, createdAt }) {
  return { id: String(_id), stationId, group, label, enabled, createdAt };
}
