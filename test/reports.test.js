import assert from 'node:assert/strict';
import test from 'node:test';
import { attachHistory, buildSeries, mergeSummary, previousRange, rowsFor, summarize } from '../src/data/environmentalData.js';
import { makeExport } from '../src/utils/reportData.js';
import { isoDate, parseIsoDate } from '../src/utils/format.js';
import { toCsv } from '../src/utils/csv.js';

const hour = 3600000;
const end = Math.floor(Date.now() / hour) * hour;
const day = 24 * hour;
const today = Math.floor(end / day) * day;
const range = { preset: 'custom', start: new Date(today - 2 * day), end: new Date(today) };
const stations = ['a', 'b'].map(id => ({ id, name: id, sensors: [{ id, group: 'air' }] }));
const point = (sensorId, ts, ...values) => ({
  sensorId, ts, count: values.length, sum: { aqi: values.reduce((a, b) => a + b) },
  min: { aqi: Math.min(...values) }, max: { aqi: Math.max(...values) },
});
const data = { asOf: end, rows: [point('a', today - 2 * day, 5), point('a', end, 10, 20),
  point('b', end, 60), point('removed', today - day, 100)] };
const list = attachHistory(stations, data);

test('UTC dates, unequal station counts and a missing day', () => {
  assert.equal(isoDate(parseIsoDate('2026-01-15')), '2026-01-15');
  assert.deepEqual(buildSeries(list, ['aqi'], range).map(r => r.aqi), [5, null, 30]);
  assert.deepEqual(summarize(list, 'aqi', range), { avg: 23.75, count: 4, min: 5, max: 60 });
  assert.equal(buildSeries(list, ['aqi'], range, 3)[0].aqi, 23.8);
});

test('24 hourly periods are separate from the previous 24', () => {
  const recent = { preset: '24h' };
  const source = attachHistory(stations, { asOf: end, rows: [point('a', end - day, 0), point('a', end, 20)] });
  assert.equal(buildSeries(source, ['aqi'], recent).length, 24);
  assert.equal(rowsFor(source[0], previousRange(recent))[0].aqi, 0);
  assert.equal(summarize(source, 'aqi', recent).avg, 20);
});

test('replaying the same hour replaces totals without duplicating samples', () => {
  const change = { from: end, asOf: end, rows: [point('b', end, 60, 20)] };
  const next = mergeSummary(mergeSummary(data, change), change);
  assert.equal(summarize(attachHistory(stations, next), 'aqi', range).count, 3);
});

test('CSV and JSON contain the same observed means, counts and extremes', () => {
  const report = JSON.parse(makeExport(list, ['air'], range, 'json').content);
  const csv = makeExport(list, ['air'], range, 'csv').content.split('\n');
  assert.equal(report.rows.length, 3);
  assert.equal(csv.length, 4);
  assert.equal(report.rows[1].aqi_mean, 15);
  assert.equal(report.rows[1].aqi_min, 10);
  assert.equal(report.rows[1].aqi_max, 20);
  assert.equal(report.rows[1].air_count, 2);
  assert.equal(report.rows[1].simulated, true);
  const headers = csv[0].split(',');
  report.rows.forEach((row, i) => {
    const fields = csv[i + 1].split(',');
    for (const key of ['timestamp', 'station_id', 'simulated', 'aqi_mean', 'aqi_min', 'aqi_max', 'air_count']) {
      assert.equal(fields[headers.findIndex(h => h.startsWith(key))], String(row[key]));
    }
  });
});

test('no data does not generate a chart or file', () => {
  assert.deepEqual(buildSeries(list, ['noise'], range), []);
  assert.equal(makeExport(list, ['water'], range, 'csv'), null);
  assert.equal(makeExport(list, ['air'], previousRange(range), 'json'), null);
});

test('spreadsheet formula prefixes are escaped while numbers stay numeric', () => {
  assert.equal(toCsv([{ name: ' =1+1', temp: -3 }], [{ key: 'name', label: 'name' },
    { key: 'temp', label: 'temp' }]), "name,temp\n' =1+1,-3");
});
