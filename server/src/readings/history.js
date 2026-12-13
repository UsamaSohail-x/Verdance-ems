import mongoose from 'mongoose';
import { z } from 'zod';
import { sensorId } from '../sensors/model.js';
import { metrics } from '../simulation/metrics.js';
import { ReadingHour } from './store.js';

const day = 86400000;
const names = Object.values(metrics).flatMap(group => Object.keys(group));
export const historyQuery = z.strictObject({
  sensorId, metric: z.enum(names), from: z.iso.date(), to: z.iso.date(),
  bucket: z.enum(['hour', 'day']).default('day'),
}).refine(({ from, to, bucket }) => {
  const days = (Date.parse(to) - Date.parse(from)) / day + 1;
  return days >= 1 && days <= (bucket === 'hour' ? 7 : 90);
});

// Both dates are inclusive UTC calendar days. Summing counts before division
// gives each observation the same weight, even for incomplete hours.
export async function queryHistory({ sensorId, metric, from, to, bucket }) {
  const points = await ReadingHour.aggregate([
    { $match: {
      sensorId: new mongoose.Types.ObjectId(sensorId),
      hour: { $gte: new Date(from), $lt: new Date(Date.parse(to) + day) },
      ['sum.' + metric]: { $exists: true },
    } },
    { $group: {
      _id: { $dateTrunc: { date: '$hour', unit: bucket, timezone: 'UTC' } },
      count: { $sum: '$count' }, sum: { $sum: '$sum.' + metric },
      min: { $min: '$min.' + metric }, max: { $max: '$max.' + metric },
    } },
    { $sort: { _id: 1 } },
    { $project: {
      _id: 0, start: '$_id', count: 1, min: 1, max: 1, average: { $divide: ['$sum', '$count'] },
    } },
  ]);
  return { simulated: true, sensorId, metric, from, to, bucket, points };
}
