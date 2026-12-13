// Simulated environmental readings.
//
// Values come from a seeded generator, so they are stable between reloads
// but they are NOT measurements. Shapes follow published seasonal patterns
// for north-west England (cool, humid autumns; traffic-driven NO2 and noise
// peaks) so the charts look plausible for a demonstration.

import { seeded, wobble } from '../utils/random';
import { TODAY, addDays, isoDate, fmtDay, fmtTime, startOfDay } from '../utils/format';
import { computeAqi } from '../utils/metrics';

export const HISTORY_DAYS = 400;
export const DATA_NOTICE = 'Simulated demonstration data. Not live sensor measurements.';

const TAU = Math.PI * 2;

function dayOfYear(d) {
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d - start) / 86400000);
}

const weatherCache = new Map();

// Network-wide daily weather, shared by every station so trends line up.
function weather(date) {
  const key = isoDate(date);
  if (weatherCache.has(key)) return weatherCache.get(key);
  const r = seeded(`wx-${key}`);
  const doy = dayOfYear(date);
  const season = Math.cos((TAU * (doy - 200)) / 365);
  const front = Math.sin((TAU * doy) / 9.3) * 0.6 + wobble(r) * 0.8;
  const w = {
    temp: 10.4 + 6.6 * season + front * 2.2,
    range: 5.5 + 2.5 * season + wobble(r) * 1.5,
    humidity: 80 - 8 * season - front * 4 + wobble(r) * 4,
    stagnation: Math.max(0, 0.9 + Math.sin((TAU * doy) / 11) * 0.6 + wobble(r) * 0.5),
    rain: Math.max(0, front + wobble(r) * 0.7),
    weekday: date.getDay(),
  };
  weatherCache.set(key, w);
  return w;
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v, d = 1) => (v == null ? null : Math.round(v * 10 ** d) / 10 ** d);

function airReading(st, w, r, hourFactor = 1) {
  const p = { pm25: 12, no2: 30, ...st.profile };
  const weekend = w.weekday === 0 || w.weekday === 6 ? 0.82 : 1;
  const pm25 = clamp(p.pm25 * (0.55 + w.stagnation * 0.55) * (1 - w.rain * 0.12) * hourFactor + wobble(r) * 2.2, 2, 160);
  const pm10 = pm25 * (1.55 + r() * 0.35) + wobble(r) * 2;
  const no2 = clamp(p.no2 * weekend * (0.7 + w.stagnation * 0.35) * hourFactor + wobble(r) * 4, 3, 200);
  const so2 = clamp(2.2 + (p.pm25 > 20 ? 3.5 : 0.8) * w.stagnation + wobble(r) * 0.8, 0.5, 60);
  const o3 = clamp(52 - no2 * 0.45 + (w.temp - 8) * 1.4 + wobble(r) * 6, 6, 160);
  const co2 = clamp(418 + no2 * 0.55 + w.stagnation * 9 + wobble(r) * 5, 405, 620);
  return {
    pm25: round(pm25),
    pm10: round(pm10),
    no2: round(no2),
    so2: round(so2),
    o3: round(o3),
    co2: Math.round(co2),
    aqi: computeAqi(pm25, pm10),
  };
}

function waterReading(st, w, r, doy) {
  const p = { sat: 0.85, turb: 8, tds: 300, ph: 7.4, ...st.profile };
  const waterTemp = 11 + 5.8 * Math.cos((TAU * (doy - 215)) / 365) + wobble(r) * 0.6;
  const doSat = 14.6 - 0.39 * waterTemp + 0.007 * waterTemp ** 2;
  const dissolved = doSat * clamp(p.sat - w.rain * 0.03 + wobble(r) * 0.03, 0.4, 1.05);
  const turbidity = clamp(p.turb * (1 + w.rain * 0.9) + wobble(r) * 1.4, 0.5, 220);
  const tds = clamp(p.tds * (1 - w.rain * 0.08) + wobble(r) * 14, 40, 1500);
  const ph = clamp(p.ph + wobble(r) * 0.12 - w.rain * 0.05, 5.5, 9.5);
  return {
    waterTemp: round(waterTemp),
    do: round(dissolved),
    turbidity: round(turbidity),
    tds: Math.round(tds),
    ph: round(ph, 2),
    wqi: waterQualityIndex({ ph, dissolved, doSat, turbidity, tds }),
  };
}

// Weighted sub-index score (0 to 100, higher is better). Weights are a
// simplified take on the NSF-WQI approach and are documented in the report.
export function waterQualityIndex({ ph, dissolved, doSat, turbidity, tds }) {
  const phScore = ph >= 7 && ph <= 8 ? 100 : clamp(100 - Math.abs(ph - 7.5) * 55, 0, 100);
  const doScore = clamp((dissolved / doSat) * 105, 0, 100);
  const turbScore = clamp(100 - Math.max(0, turbidity - 4) * 2.6, 0, 100);
  const tdsScore = clamp(100 - Math.max(0, tds - 200) * 0.14, 0, 100);
  return Math.round(phScore * 0.25 + doScore * 0.35 + turbScore * 0.25 + tdsScore * 0.15);
}

function climateReading(st, w, r) {
  const heat = st.profile?.heat ?? 0;
  const temp = w.temp + heat + wobble(r) * 0.6;
  const spread = Math.max(2, w.range + wobble(r));
  return {
    temp: round(temp),
    tempMax: round(temp + spread * 0.55),
    tempMin: round(temp - spread * 0.45),
    humidity: Math.round(clamp(w.humidity - heat * 2 + wobble(r) * 2, 35, 100)),
  };
}

function noiseReading(st, w, r, hourFactor = 1) {
  const base = st.profile?.noise ?? 58;
  const weekend = w.weekday === 0 || w.weekday === 6 ? -1.6 : 0;
  const noise = base + weekend + (hourFactor - 1) * 9 + wobble(r) * 1.6;
  const peak = noise + (st.profile?.peaky ? 24 + r() * 8 : 14 + r() * 7);
  return { noise: round(noise), noisePeak: round(peak) };
}

function readingFor(st, date, hour = null) {
  const w = weather(date);
  const tag = hour == null ? isoDate(date) : `${isoDate(date)}-${hour}`;
  const r = seeded(`${st.id}-${tag}`);
  const doy = dayOfYear(date);
  // Traffic-shaped diurnal curve: low overnight, peaks at commuter hours.
  const traffic =
    hour == null
      ? 1
      : 0.6 + 0.5 * Math.exp(-((hour - 8.5) ** 2) / 4) + 0.55 * Math.exp(-((hour - 17.5) ** 2) / 5) + (hour > 6 && hour < 22 ? 0.2 : 0);
  const out = {};
  const g = st.groups;
  if (g.includes('air')) Object.assign(out, airReading(st, w, r, traffic));
  if (g.includes('water')) Object.assign(out, waterReading(st, w, r, doy));
  if (g.includes('climate')) {
    const c = climateReading(st, w, r);
    if (hour != null) {
      const diurnal = Math.cos((TAU * (hour - 15)) / 24);
      c.temp = round(c.temp + diurnal * (c.tempMax - c.tempMin) * 0.5);
      c.humidity = Math.round(clamp(c.humidity - diurnal * 8, 35, 100));
    }
    Object.assign(out, c);
  }
  if (g.includes('noise')) Object.assign(out, noiseReading(st, w, r, traffic));
  return out;
}

function isDropped(st, date, hourTs = null) {
  if (!st.groups.length) return true;
  if (st.installed && isoDate(date) < st.installed) return true;
  const now = Date.now();
  if (st.status === 'offline') {
    const cutoff = now - (st.offlineDays ?? 1) * 86400000;
    const ts = hourTs ?? date.getTime() + 43200000;
    if (ts > cutoff) return true;
  }
  // Occasional short gaps so charts show how missing data is handled.
  const r = seeded(`gap-${st.id}-${isoDate(date)}`);
  return hourTs == null && r() < 0.012;
}

const dailyCache = new Map();

export function dailySeries(st) {
  const key = `${st.id}|${st.installed}|${st.status}|${st.groups.join(',')}`;
  if (dailyCache.has(key)) return dailyCache.get(key);
  const rows = [];
  for (let i = HISTORY_DAYS - 1; i >= 0; i--) {
    const date = addDays(TODAY, -i);
    const dropped = isDropped(st, date);
    rows.push({ date: isoDate(date), ts: date.getTime(), missing: dropped, ...(dropped ? {} : readingFor(st, date)) });
  }
  dailyCache.set(key, rows);
  return rows;
}

const hourlyCache = new Map();

export function hourlySeries(st) {
  const key = `${st.id}|${st.installed}|${st.status}|${st.groups.join(',')}`;
  if (hourlyCache.has(key)) return hourlyCache.get(key);
  const now = new Date();
  now.setMinutes(0, 0, 0);
  const rows = [];
  for (let i = 47; i >= 0; i--) {
    const t = new Date(now.getTime() - i * 3600000);
    const day = startOfDay(t);
    const dropped = isDropped(st, day, t.getTime());
    rows.push({ ts: t.getTime(), missing: dropped, ...(dropped ? {} : readingFor(st, day, t.getHours())) });
  }
  hourlyCache.set(key, rows);
  return rows;
}

export function latestReading(st) {
  const rows = hourlySeries(st);
  for (let i = rows.length - 1; i >= 0; i--) if (!rows[i].missing) return rows[i];
  const days = dailySeries(st);
  for (let i = days.length - 1; i >= 0; i--) if (!days[i].missing) return { ...days[i], ts: days[i].ts + 43200000 };
  return null;
}

export function lastUpdate(st) {
  const r = latestReading(st);
  if (!r) return null;
  // Stagger update times a little so the list does not show identical stamps.
  const offset = (seeded(`upd-${st.id}`)() * 14) | 0;
  return st.status === 'offline' ? r.ts : Math.min(Date.now(), r.ts + offset * 60000);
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
  if (range.preset === '24h') return { start: TODAY, end: TODAY, hourly: true };
  const days = { '7d': 7, '30d': 30, '90d': 90 }[range.preset] ?? 7;
  return { start: addDays(TODAY, -(days - 1)), end: TODAY, hourly: false };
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

function rowsInRange(st, range) {
  if (range.preset === '__prevDay') {
    return hourlySeries(st).slice(0, 24);
  }
  const { start, end, hourly } = resolveRange(range);
  if (hourly) return hourlySeries(st).slice(24);
  const s = start.getTime();
  const e = end.getTime();
  return dailySeries(st).filter((r) => r.ts >= s && r.ts <= e);
}

const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);

// Average each metric across the given stations for every time bucket.
export function buildSeries(stationList, metrics, range, bucketDays = 1) {
  const { hourly } = resolveRange(range);
  const perStation = stationList.map((st) => rowsInRange(st, range));
  const len = Math.max(0, ...perStation.map((r) => r.length));
  const out = [];
  for (let i = 0; i < len; i += bucketDays) {
    const ref = perStation.find((r) => r[i])?.[i];
    if (!ref) continue;
    const row = {
      ts: ref.ts,
      label: hourly ? fmtTime(ref.ts) : fmtDay(ref.ts),
    };
    for (const m of metrics) {
      const vals = [];
      perStation.forEach((rows) => {
        for (let j = i; j < Math.min(i + bucketDays, rows.length); j++) {
          const v = rows[j]?.[m];
          if (v != null) vals.push(v);
        }
      });
      row[m] = vals.length ? round(mean(vals), m === 'ph' ? 2 : 1) : null;
    }
    out.push(row);
  }
  return out;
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

export function summarize(stationList, metric, range) {
  const vals = [];
  stationList.forEach((st) =>
    rowsInRange(st, range).forEach((r) => {
      if (r[metric] != null) vals.push(r[metric]);
    }),
  );
  if (!vals.length) return { avg: null, min: null, max: null, count: 0 };
  return {
    avg: mean(vals),
    min: Math.min(...vals),
    max: Math.max(...vals),
    count: vals.length,
  };
}

export function latestAverage(stationList, metric) {
  const vals = stationList
    .map((st) => latestReading(st)?.[metric])
    .filter((v) => v != null);
  return vals.length ? mean(vals) : null;
}

export function stationsFor(stationList, group) {
  return stationList.filter((s) => s.groups.includes(group));
}

export function reportingStations(stationList) {
  return stationList.filter((s) => s.status !== 'offline');
}
