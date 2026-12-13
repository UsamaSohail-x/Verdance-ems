// Adapted from Verdance's original simulation. All values are synthetic.
import { seeded, wobble } from './random.js';

const PM25_BREAKS = [
  [0, 9.0, 0, 50],
  [9.1, 35.4, 51, 100],
  [35.5, 55.4, 101, 150],
  [55.5, 125.4, 151, 200],
  [125.5, 225.4, 201, 300],
  [225.5, 325.4, 301, 500],
];
const PM10_BREAKS = [
  [0, 54, 0, 50],
  [55, 154, 51, 100],
  [155, 254, 101, 150],
  [255, 354, 151, 200],
  [355, 424, 201, 300],
  [425, 604, 301, 500],
];

function subIndex(value, table) {
  if (value == null) return null;
  const v = Math.max(0, value);
  for (const [cLo, cHi, iLo, iHi] of table) {
    if (v <= cHi) return Math.round(((iHi - iLo) / (cHi - cLo)) * (v - cLo) + iLo);
  }
  return 500;
}

export function computeAqi(pm25, pm10) {
  const a = subIndex(pm25 == null ? null : Math.round(pm25 * 10) / 10, PM25_BREAKS);
  const b = subIndex(pm10 == null ? null : Math.round(pm10), PM10_BREAKS);
  if (a == null && b == null) return null;
  return Math.max(a ?? 0, b ?? 0);
}

const TAU = Math.PI * 2;

function dayOfYear(date) {
  return Math.floor((date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 0)) / 86400000);
}

// Network-wide daily weather, shared by every station so trends line up.
function weather(date) {
  const key = date.toISOString().slice(0, 10);
  const r = seeded(`wx-${key}`);
  const doy = dayOfYear(date);
  const season = Math.cos((TAU * (doy - 200)) / 365);
  const front = Math.sin((TAU * doy) / 9.3) * 0.6 + wobble(r) * 0.8;
  return {
    temp: 10.4 + 6.6 * season + front * 2.2,
    range: 5.5 + 2.5 * season + wobble(r) * 1.5,
    humidity: 80 - 8 * season - front * 4 + wobble(r) * 4,
    stagnation: Math.max(0, 0.9 + Math.sin((TAU * doy) / 11) * 0.6 + wobble(r) * 0.5),
    rain: Math.max(0, front + wobble(r) * 0.7),
    weekday: date.getUTCDay(),
  };
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v, d = 1) => (v == null ? null : Math.round(v * 10 ** d) / 10 ** d);

function airReading(st, w, r, hourFactor = 1) {
  const p = { pm25: 12, no2: 30, ...st.profile };
  const weekend = w.weekday === 0 || w.weekday === 6 ? 0.82 : 1;
  const pm25 = clamp(p.pm25 * (0.55 + w.stagnation * 0.55) * (1 - w.rain * 0.12) * hourFactor + wobble(r) * 2.2, 2, 160);
  const pm10 = Math.max(pm25, pm25 * (1.55 + r() * 0.35) + wobble(r) * 2);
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
    aqi: computeAqi(round(pm25), round(pm10)),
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

// Demonstration index, not a certified water assessment.
export function waterQualityIndex({ ph, dissolved, doSat, turbidity, tds }) {
  const phScore = ph >= 7 && ph <= 8 ? 100 : clamp(100 - Math.abs(ph - 7.5) * 55, 0, 100);
  const doScore = clamp((dissolved / doSat) * 105, 0, 100);
  const turbScore = clamp(100 - Math.max(0, turbidity - 4) * 2.6, 0, 100);
  const tdsScore = clamp(100 - Math.max(0, tds - 200) * 0.14, 0, 100);
  return Math.round(phScore * 0.25 + doScore * 0.35 + turbScore * 0.25 + tdsScore * 0.15);
}

function climateReading(st, w, r, hour) {
  const heat = st.profile?.heat ?? 0;
  const swing = Math.cos((TAU * (hour - 15)) / 24);
  return {
    temp: round(w.temp + heat + swing * w.range + wobble(r) * 0.6),
    humidity: Math.round(clamp(w.humidity - heat * 2 + wobble(r) * 2 - swing * 8, 35, 100)),
  };
}

function noiseReading(st, w, r, hourFactor = 1) {
  const base = st.profile?.noise ?? 58;
  const weekend = w.weekday === 0 || w.weekday === 6 ? -1.6 : 0;
  const noise = base + weekend + (hourFactor - 1) * 9 + wobble(r) * 1.6;
  const peak = noise + (st.profile?.peaky ? 24 + r() * 8 : 14 + r() * 7);
  return { noise: round(noise), noisePeak: round(peak) };
}

export function measurements(station, sensor, slot) {
  const date = new Date(slot);
  const hour = date.getUTCHours() + date.getUTCMinutes() / 60;
  const w = weather(date);
  const r = seeded([station.id, sensor.id, sensor.group, slot].join('|'));
  const traffic = 0.6 + 0.5 * Math.exp(-((hour - 8.5) ** 2) / 4)
    + 0.55 * Math.exp(-((hour - 17.5) ** 2) / 5) + (hour > 6 && hour < 22 ? 0.2 : 0);
  switch (sensor.group) {
    case 'air': return airReading(station, w, r, traffic);
    case 'water': return waterReading(station, w, r, dayOfYear(date));
    case 'climate': return climateReading(station, w, r, hour);
    case 'noise': return noiseReading(station, w, r, traffic);
    default: throw new Error('Unknown sensor group.');
  }
}
