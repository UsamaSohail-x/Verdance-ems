import { ReadingHour } from './store.js';
import { metrics } from '../simulation/metrics.js';
import { Sensor } from '../sensors/model.js';

const names = Object.values(metrics).flatMap(Object.keys);
const day = 86400000;
const hour = 3600000;

// Preserve two full 24-hour windows for comparisons. Older rows need only
// one entry per UTC day per sensor, regardless of the sampling interval.
export async function networkSummary(recent, now = Date.now()) {
  const today = Math.floor(now / day) * day;
  const current = Math.floor(now / hour) * hour;
  const from = recent ? current - hour : today - 189 * day;
  const group = {
    _id: {
      sensorId: '$sensorId',
      start: { $cond: [
        { $gte: ['$hour', new Date(today - 2 * day)] },
        '$hour',
        { $dateTrunc: { date: '$hour', unit: 'day', timezone: 'UTC' } },
      ] },
    },
    count: { $sum: '$count' },
  };
  for (const key of names) {
    group['sum_' + key] = { $sum: '$sum.' + key };
    group['min_' + key] = { $min: '$min.' + key };
    group['max_' + key] = { $max: '$max.' + key };
  }
  const ids = await Sensor.distinct('_id');
  const results = await ReadingHour.aggregate([
    { $match: { sensorId: { $in: ids }, hour: { $gte: new Date(from), $lte: new Date(current) } } },
    { $group: group },
  ]).option({ maxTimeMS: 12000 });

  const rows = results.map(entry => {
    const row = {
      sensorId: String(entry._id.sensorId), ts: entry._id.start.getTime(),
      count: entry.count, sum: {}, min: {}, max: {},
    };
    for (const key of names) {
      if (entry['min_' + key] == null) continue;
      for (const op of ['sum', 'min', 'max']) row[op][key] = entry[op + '_' + key];
    }
    return row;
  });
  return { simulated: true, asOf: now, from, rows };
}
