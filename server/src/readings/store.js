import { evaluateAlerts } from '../alerts/evaluate.js';
import mongoose from 'mongoose';
import { validValues } from '../simulation/simulator.js';

const daySeconds = 86400;
const sample = new mongoose.Schema({
  stationId: { type: String, required: true },
  sensorId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'Sensor' },
  group: { type: String, required: true },
  values: { type: Object, required: true, validate(values) { return validValues(this.group, values); } },
}, { _id: false });

// One document per sampling slot keeps all simultaneous measurements together.
const batchSchema = new mongoose.Schema({
  _id: Date,
  sampledAt: { type: Date, required: true },
  simulated: { type: Boolean, required: true, validate: value => value === true },
  intervalMs: { type: Number, required: true, min: 10000, max: 3600000 },
  rejected: { type: Number, required: true, min: 0 },
  readings: [sample],
}, { versionKey: false });
batchSchema.index({ sampledAt: 1 }, { expireAfterSeconds: 2 * daySeconds });
export const Reading = mongoose.model('Reading', batchSchema, 'readings');

const hourSchema = new mongoose.Schema({
  sensorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sensor', required: true },
  hour: { type: Date, required: true },
  count: Number, sum: Object, min: Object, max: Object,
}, { versionKey: false });
hourSchema.index({ sensorId: 1, hour: 1 }, { unique: true });
hourSchema.index({ hour: 1 }, { expireAfterSeconds: 190 * daySeconds });
export const ReadingHour = mongoose.model('ReadingHour', hourSchema, 'readinghours');

export async function prepareReadings() {
  await Reading.createIndexes();
  await ReadingHour.createIndexes();
}

function hourlyChange(row, hour) {
  const inc = { count: 1 };
  const min = {};
  const max = {};
  // Metric names and complete numeric values were validated before this step.
  for (const [metric, value] of Object.entries(row.values)) {
    inc['sum.' + metric] = value;
    min['min.' + metric] = value;
    max['max.' + metric] = value;
  }
  return { updateOne: {
    filter: { sensorId: row.sensorId, hour },
    update: { $inc: inc, $min: min, $max: max },
    upsert: true,
  } };
}

export async function persistBatch(batch) {
  const time = Date.parse(batch.sampledAt);
  const slot = new Date(Math.floor(time / batch.intervalMs) * batch.intervalMs);
  const hour = new Date(Math.floor(time / 3600000) * 3600000);
  const doc = new Reading({ ...batch, _id: slot });
  await doc.validate();
  const ids = doc.readings.map(row => String(row.sensorId));
  if (new Set(ids).size !== ids.length) throw new Error('Repeated sensor in batch.');

  return mongoose.connection.transaction(async session => {
    const write = await Reading.collection.updateOne({ _id: slot },
      { $setOnInsert: doc.toObject() }, { upsert: true, session });
    if (!write.upsertedCount) {
      // A restart or retry within a slot must not count its samples twice.
      const saved = await Reading.findById(slot).session(session).lean();
      return {
        sampledAt: saved.sampledAt.toISOString(), intervalMs: saved.intervalMs,
        simulated: saved.simulated, rejected: saved.rejected,
        readings: saved.readings.map(row => ({ ...row, sensorId: String(row.sensorId) })),
      };
    }
    if (ids.length) {
      await ReadingHour.collection.bulkWrite(doc.readings.map(row => hourlyChange(row, hour)), { session });
    }
    const changed = await evaluateAlerts(doc.readings, doc.sampledAt, session);
    return changed ? { ...batch, alertsChanged: true } : batch;
  });
}
