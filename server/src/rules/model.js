import mongoose from 'mongoose';
import { z } from 'zod';
import { sensorId } from '../sensors/model.js';
import { metrics } from '../simulation/metrics.js';

export { metrics };
const names = Object.values(metrics).flatMap(group => Object.keys(group));
const operators = ['gt', 'lt'];
const levels = ['info', 'warning', 'critical'];
const editable = z.strictObject({
  operator: z.enum(operators), threshold: z.number(), severity: z.enum(levels), enabled: z.boolean(),
});
export const createRule = editable.extend({ sensorId, metric: z.enum(names) });
export const patchRule = editable.partial().refine(input => Object.keys(input).length > 0);
export const ruleId = z.string().regex(/^[a-f0-9]{24}$/);

export function validThreshold(group, metric, threshold) {
  const limits = metrics[group]?.[metric];
  return Array.isArray(limits) && Number.isFinite(threshold) && threshold >= limits[0] && threshold <= limits[1];
}

const schema = new mongoose.Schema({
  sensorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sensor', required: true, immutable: true },
  metric: { type: String, enum: names, required: true, immutable: true },
  operator: { type: String, enum: operators, required: true },
  threshold: { type: Number, required: true },
  severity: { type: String, enum: levels, required: true },
  enabled: { type: Boolean, required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
}, { timestamps: true, collection: 'alertrules' });

schema.index({ sensorId: 1, metric: 1, operator: 1, threshold: 1 }, { unique: true });
export const AlertRule = mongoose.model('AlertRule', schema);

export function publicRule({ _id, sensorId, metric, operator, threshold, severity, enabled }) {
  return { id: String(_id), sensorId: String(sensorId), metric, operator, threshold, severity, enabled };
}

export class RuleDependencyError extends Error {}

export async function checkRuleDependencies(sensorIds, session) {
  if (await AlertRule.exists({ sensorId: { $in: sensorIds } }).session(session)) {
    throw new RuleDependencyError('Remove linked alert rules in Settings > Notifications first.');
  }
}
