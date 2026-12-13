import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  ruleId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'AlertRule' },
  sensorId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'Sensor' },
  stationId: { type: String, required: true },
  category: { type: String, required: true },
  metric: { type: String, required: true },
  operator: { type: String, enum: ['gt', 'lt'], required: true },
  threshold: { type: Number, required: true },
  value: { type: Number, required: true },
  severity: { type: String, enum: ['info', 'warning', 'critical'], required: true },
  openedAt: { type: Date, required: true },
  open: { type: Boolean, required: true, default: true },
  acknowledgedAt: Date,
  acknowledgedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  closedAt: Date,
  reason: { type: String, enum: ['recovered', 'rule-changed', 'rule-inactive'] },
  simulated: { type: Boolean, required: true, default: true },
}, { versionKey: false });

// An acknowledgement keeps the incident open until its condition clears.
schema.index({ ruleId: 1 }, { unique: true, partialFilterExpression: { open: true } });
schema.index({ open: 1, openedAt: -1 });
schema.index({ closedAt: 1 }, { expireAfterSeconds: 190 * 86400 });
export const Alert = mongoose.model('Alert', schema);

export function publicAlert(record) {
  const { _id, ruleId, sensorId, stationId, category, metric, operator, threshold,
    value, severity, openedAt, open, acknowledgedAt, closedAt, reason, simulated } = record;
  return { id: String(_id), ruleId, sensorId, stationId, category, metric, operator,
    threshold, value, severity, openedAt, open, acknowledgedAt, closedAt, reason, simulated };
}
