// Metric definitions, units and classification bands used across the app.

// US EPA AQI breakpoints (PM2.5 table as revised in 2024).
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

export const AQI_BANDS = [
  { max: 50, label: 'Good', short: 'Good', color: '#299764', tone: 'good', advice: 'Air quality is satisfactory and poses little or no risk.' },
  { max: 100, label: 'Moderate', short: 'Moderate', color: '#E4A23A', tone: 'moderate', advice: 'Acceptable, though unusually sensitive people may notice effects.' },
  { max: 150, label: 'Unhealthy for sensitive groups', short: 'Sensitive', color: '#E58B35', tone: 'warning', advice: 'People with heart or lung conditions, older adults and children should limit long outdoor exertion.' },
  { max: 200, label: 'Unhealthy', short: 'Unhealthy', color: '#D9534F', tone: 'critical', advice: 'Everyone may begin to feel effects; sensitive groups more seriously.' },
  { max: 300, label: 'Very unhealthy', short: 'Very unhealthy', color: '#8E4BA8', tone: 'critical', advice: 'Health alert: the risk of effects is increased for everyone.' },
  { max: 500, label: 'Hazardous', short: 'Hazardous', color: '#7A2E3A', tone: 'critical', advice: 'Emergency conditions. Everyone is more likely to be affected.' },
];

export function aqiBand(aqi) {
  if (aqi == null) return null;
  return AQI_BANDS.find((b) => aqi <= b.max) ?? AQI_BANDS[AQI_BANDS.length - 1];
}

export const WQI_BANDS = [
  { min: 90, label: 'Excellent', color: '#299764', tone: 'good' },
  { min: 70, label: 'Good', color: '#2F7D59', tone: 'good' },
  { min: 50, label: 'Fair', color: '#E4A23A', tone: 'moderate' },
  { min: 25, label: 'Poor', color: '#E58B35', tone: 'warning' },
  { min: 0, label: 'Very poor', color: '#D9534F', tone: 'critical' },
];

export function wqiBand(wqi) {
  if (wqi == null) return null;
  return WQI_BANDS.find((b) => wqi >= b.min);
}

export const NOISE_BANDS = [
  { max: 55, label: 'Low', color: '#299764', tone: 'good', note: 'Below the level where most people report annoyance.' },
  { max: 65, label: 'Moderate', color: '#E4A23A', tone: 'moderate', note: 'Typical of busy residential streets.' },
  { max: 70, label: 'High', color: '#E58B35', tone: 'warning', note: 'Sustained exposure is linked to sleep disturbance and stress.' },
  { max: 200, label: 'Very high', color: '#D9534F', tone: 'critical', note: 'Above most local action thresholds for daytime noise.' },
];

export function noiseBand(db) {
  if (db == null) return null;
  return NOISE_BANDS.find((b) => db < b.max) ?? NOISE_BANDS[NOISE_BANDS.length - 1];
}

// Simple comfort bands for outdoor temperature (°C) and relative humidity (%).
export function tempBand(c) {
  if (c == null) return null;
  if (c < 0) return { label: 'Freezing', tone: 'info', color: '#4C8BCB' };
  if (c < 10) return { label: 'Cold', tone: 'info', color: '#4C8BCB' };
  if (c < 24) return { label: 'Mild', tone: 'good', color: '#299764' };
  if (c < 30) return { label: 'Warm', tone: 'moderate', color: '#E4A23A' };
  return { label: 'Hot', tone: 'critical', color: '#D9534F' };
}

export function humidityBand(rh) {
  if (rh == null) return null;
  if (rh < 30) return { label: 'Dry', tone: 'moderate', color: '#E4A23A' };
  if (rh <= 70) return { label: 'Comfortable', tone: 'good', color: '#299764' };
  if (rh <= 90) return { label: 'Humid', tone: 'info', color: '#4C8BCB' };
  return { label: 'Saturated', tone: 'moderate', color: '#E4A23A' };
}

export function phBand(ph) {
  if (ph == null) return null;
  if (ph >= 6.5 && ph <= 8.5) return { label: 'Within range', tone: 'good' };
  return { label: 'Out of range', tone: 'critical' };
}

export const METRICS = {
  aqi: { label: 'AQI', long: 'Air Quality Index', unit: '', decimals: 0 },
  pm25: { label: 'PM2.5', long: 'Fine particulate matter', unit: 'µg/m³', decimals: 1, limit: 15, limitLabel: 'WHO 24-hour guideline' },
  pm10: { label: 'PM10', long: 'Coarse particulate matter', unit: 'µg/m³', decimals: 1, limit: 45, limitLabel: 'WHO 24-hour guideline' },
  no2: { label: 'NO₂', long: 'Nitrogen dioxide', unit: 'µg/m³', decimals: 1, limit: 25, limitLabel: 'WHO 24-hour guideline' },
  so2: { label: 'SO₂', long: 'Sulphur dioxide', unit: 'µg/m³', decimals: 1, limit: 40, limitLabel: 'WHO 24-hour guideline' },
  o3: { label: 'O₃', long: 'Ozone', unit: 'µg/m³', decimals: 1, limit: 100, limitLabel: 'WHO 8-hour guideline' },
  co2: { label: 'CO₂', long: 'Carbon dioxide', unit: 'ppm', decimals: 0 },
  temp: { label: 'Temperature', long: 'Air temperature', unit: '°C', decimals: 1 },
  tempMax: { label: 'Max temperature', long: 'Daily maximum', unit: '°C', decimals: 1 },
  tempMin: { label: 'Min temperature', long: 'Daily minimum', unit: '°C', decimals: 1 },
  humidity: { label: 'Humidity', long: 'Relative humidity', unit: '%', decimals: 0 },
  noise: { label: 'Noise', long: 'Equivalent continuous level (LAeq)', unit: 'dB(A)', decimals: 1 },
  noisePeak: { label: 'Peak noise', long: 'Maximum level (LAmax)', unit: 'dB(A)', decimals: 1 },
  wqi: { label: 'WQI', long: 'Water Quality Index', unit: '', decimals: 0 },
  ph: { label: 'pH', long: 'Acidity / alkalinity', unit: '', decimals: 2 },
  do: { label: 'Dissolved O₂', long: 'Dissolved oxygen', unit: 'mg/L', decimals: 1 },
  turbidity: { label: 'Turbidity', long: 'Turbidity', unit: 'NTU', decimals: 1 },
  waterTemp: { label: 'Water temp.', long: 'Water temperature', unit: '°C', decimals: 1 },
  tds: { label: 'TDS', long: 'Total dissolved solids', unit: 'mg/L', decimals: 0 },
};

export const TONE_COLORS = {
  good: '#299764',
  moderate: '#E4A23A',
  warning: '#E58B35',
  critical: '#D9534F',
  info: '#4C8BCB',
  neutral: '#78857D',
};
