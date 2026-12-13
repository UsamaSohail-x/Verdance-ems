import { addDays, fmtDay, fmtTime, startOfDay } from '../utils/format.js';

export const HISTORY_DAYS = 190;
export const DATA_NOTICE = 'Simulated measurements stored in MongoDB. Times and dates are UTC. Gaps mean no recorded samples.';
const hour = 3600000;
const day = 24 * hour;

// Recent responses contain complete hour totals. Replace those hours,
// including the previous hour at rollover, instead of adding them twice.
export function mergeSummary(previous, update) {
  if (!previous) return update;
  return { ...update, rows: previous.rows.filter(r => r.ts < update.from).concat(update.rows) };
}

function collect(stats, key, sum, count, min, max) {
  const item = stats[key] ??= { sum: 0, count: 0, min: Infinity, max: -Infinity };
  item.sum += sum;
  item.count += count;
  item.min = Math.min(item.min, min);
  item.max = Math.max(item.max, max);
}

function periodRows(rows, size) {
  const periods = new Map();
  for (const row of rows) {
    const ts = Math.floor(row.ts / size) * size;
    if (!periods.has(ts)) periods.set(ts, { ts, stats: {} });
    const { stats } = periods.get(ts);
    for (const [key, sum] of Object.entries(row.sum)) {
      collect(stats, key, sum, row.count, row.min[key], row.max[key]);
    }
  }
  return [...periods.values()].sort((a, b) => a.ts - b.ts).map(row => {
    for (const [key, stat] of Object.entries(row.stats)) row[key] = stat.sum / stat.count;
    return row;
  });
}

export function attachHistory(stations, summary) {
  if (!stations || !summary) return stations;
  const indexed = new Map();
  for (const row of summary.rows) {
    if (!indexed.has(row.sensorId)) indexed.set(row.sensorId, []);
    indexed.get(row.sensorId).push(row);
  }
  const cutoff = startOfDay(summary.asOf).getTime() - 2 * day;
  return stations.map(st => {
    const rows = st.sensors.flatMap(sensor => indexed.get(sensor.id) ?? []);
    return { ...st, daily: periodRows(rows, day), hourly: periodRows(rows.filter(r => r.ts >= cutoff), hour) };
  });
}

export function latestReading(st) {
  return st.latest ?? null;
}

export function lastUpdate(st) {
  return st.latest?.ts ?? null;
}

// ---------- Date ranges ----------

export const RANGE_PRESETS = [
  { id: '24h', label: 'Last 24 hours', short: '24h' },
  { id: '7d', label: 'Last 7 days', short: '7d' },
  { id: '30d', label: 'Last 30 days', short: '30d' },
  { id: '90d', label: 'Last 90 days', short: '90d' },
];

export function resolveRange(range) {
  if (range.preset === 'custom') {
    return { start: startOfDay(range.start), end: startOfDay(range.end), hourly: false };
  }
  if (range.preset === '24h' || range.preset === '__prevDay') {
    const end = Math.floor(Date.now() / hour) * hour - (range.preset === '__prevDay' ? day : 0);
    return { start: new Date(end - 23 * hour), end: new Date(end), hourly: true };
  }
  const today = startOfDay(Date.now());
  const days = { '7d': 7, '30d': 30, '90d': 90 }[range.preset] ?? 7;
  return { start: addDays(today, -(days - 1)), end: today, hourly: false };
}

export function previousRange(range) {
  const { start, end, hourly } = resolveRange(range);
  if (hourly) return { preset: '__prevDay' };
  const len = Math.round((end - start) / 86400000) + 1;
  return { preset: 'custom', start: addDays(start, -len), end: addDays(start, -1) };
}

export function rangeLabel(range) {
  if (range.preset === 'custom') return `${fmtDay(range.start)} – ${fmtDay(range.end)}`;
  return RANGE_PRESETS.find((p) => p.id === range.preset)?.label ?? '';
}

export function rowsFor(st, range) {
  const { start, end, hourly } = resolveRange(range);
  const rows = hourly ? st.hourly : st.daily;
  return (rows ?? []).filter(row => row.ts >= +start && row.ts <= +end);
}

function combine(rows, metric) {
  const key = metric === 'tempMin' || metric === 'tempMax' ? 'temp' : metric;
  const totals = {};
  for (const row of rows) {
    const item = row.stats[key];
    if (item) collect(totals, key, item.sum, item.count, item.min, item.max);
  }
  const stat = totals[key];
  if (!stat) return { avg: null, min: null, max: null, count: 0 };
  return { avg: stat.sum / stat.count, min: stat.min, max: stat.max, count: stat.count };
}

// Join by UTC timestamp. Missing station-days must never shift subsequent points.
export function buildSeries(stations, metrics, range, bucketDays = 1) {
  const { start, end, hourly } = resolveRange(range);
  const step = hourly ? hour : day * bucketDays;
  const bins = Array.from({ length: Math.floor((end - start) / step) + 1 }, () => []);
  for (const st of stations) {
    for (const row of rowsFor(st, range)) bins[Math.floor((row.ts - start) / step)]?.push(row);
  }
  let populated = false;
  const series = bins.map((rows, i) => {
    const ts = +start + i * step;
    const point = { ts, label: hourly ? fmtTime(ts) : fmtDay(ts) };
    for (const key of metrics) {
      const stat = combine(rows, key);
      const value = key === 'tempMax' ? stat.max : key === 'tempMin' ? stat.min : stat.avg;
      point[key] = value == null ? null : Number(value.toFixed(key === 'ph' ? 2 : 1));
      if (value != null) populated = true;
    }
    return point;
  });
  return populated ? series : [];
}

// Automatically bucket long daily ranges so charts stay readable.
export function autoBucket(range) {
  const { start, end, hourly } = resolveRange(range);
  if (hourly) return 1;
  const days = Math.round((end - start) / 86400000) + 1;
  if (days > 120) return 7;
  if (days > 45) return 3;
  return 1;
}

export function summarize(stations, metric, range) {
  return combine(stations.flatMap(st => rowsFor(st, range)), metric);
}

export function latestAverage(stationList, metric) {
  const vals = stationList
    .map((st) => latestReading(st)?.[metric])
    .filter((v) => v != null);
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}

export function stationsFor(stationList, group) {
  return stationList.filter((s) => s.sensors.some(sensor => sensor.group === group));
}

export function reportingStations(stationList, metric) {
  return stationList.filter((s) => s.status === 'active' && s.latest && (!metric || s.latest[metric] != null));
}
