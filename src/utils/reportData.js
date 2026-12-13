import { DATA_NOTICE, rangeLabel, resolveRange, rowsFor } from '../data/environmentalData.js';
import { METRICS } from './metrics.js';
import { toCsv } from './csv.js';

export const GROUP_METRICS = {
  air: ['aqi', 'pm25', 'pm10', 'no2', 'so2', 'o3', 'co2'],
  water: ['wqi', 'ph', 'do', 'turbidity', 'waterTemp', 'tds'],
  climate: ['temp', 'humidity'],
  noise: ['noise', 'noisePeak'],
};

// One row per observed station-period. A sensor measures its complete group
// together, so the count for a group applies to all of that group's means.
export function makeExport(stations, groups, range, format) {
  const { hourly, start, end } = resolveRange(range);
  const metrics = groups.flatMap(group => GROUP_METRICS[group]);
  const units = {};
  const columns = ['timestamp', 'period', 'simulated', 'station_id', 'station_name',
    ...groups.map(group => group + '_count')].map(key => ({ key, label: key }));
  for (const metric of metrics) {
    for (const op of ['mean', 'min', 'max']) {
      const key = metric + '_' + op;
      const unit = METRICS[metric].unit;
      units[key] = unit;
      columns.push({ key, label: unit ? key + ' (' + unit + ')' : key });
    }
  }
  const rows = [];
  for (const station of stations) {
    for (const point of rowsFor(station, range)) {
      if (!metrics.some(key => point.stats[key])) continue;
      const row = {
        timestamp: new Date(point.ts).toISOString(), period: hourly ? 'hour' : 'day',
        simulated: true, station_id: station.id, station_name: station.name,
      };
      for (const group of groups) {
        row[group + '_count'] = point.stats[GROUP_METRICS[group][0]]?.count ?? 0;
      }
      for (const key of metrics) {
        row[key + '_mean'] = point[key] ?? null;
        row[key + '_min'] = point.stats[key]?.min ?? null;
        row[key + '_max'] = point.stats[key]?.max ?? null;
      }
      rows.push(row);
    }
  }
  if (!rows.length) return null;
  const content = format === 'csv' ? toCsv(rows, columns) : JSON.stringify({
    notice: DATA_NOTICE, range: rangeLabel(range), firstPeriod: start, lastPeriod: end,
    generated: new Date().toISOString(), units, rows,
  }, null, 2);
  return { content, count: rows.length, mime: format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json' };
}
