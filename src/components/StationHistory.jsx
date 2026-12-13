import { useEffect, useState } from 'react';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { METRICS } from '../utils/metrics';
import { fmtNum } from '../utils/format';
import { ChartTooltip } from './ChartCard';

const primary = { air: 'aqi', water: 'wqi', climate: 'temp', noise: 'noise' };
const day = 86400000;
const utcDate = time => new Date(time).toISOString().slice(0, 10);

export default function StationHistory({ sensors }) {
  const { request } = useAuth();
  const { temp } = useApp();
  const [selection, setSelection] = useState('');
  const [days, setDays] = useState(14);
  const [end, setEnd] = useState('');
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const sensor = sensors.find(item => item.id === selection) ?? sensors[0];
  const metric = primary[sensor?.group];
  const to = end || utcDate(Date.now());
  const from = utcDate(Date.parse(to) - (days - 1) * day);
  const bucket = days === 1 ? 'hour' : 'day';
  const query = sensor ? new URLSearchParams({ sensorId: sensor.id, metric, from, to, bucket }).toString() : '';

  useEffect(() => {
    if (!query) return;
    let active = true;
    request('/readings/history?' + query).then(data => {
      if (active) setResult({ query, revision, points: data.points });
    }).catch(error => {
      if (active) setResult({ query, revision, error: error.message });
    });
    return () => { active = false; };
  }, [request, query, revision]);

  if (!sensor) return null;
  const current = result?.query === query && result.revision === revision ? result : null;
  const points = current?.points || [];
  const count = points.reduce((total, p) => total + p.count, 0);
  const average = count ? points.reduce((total, p) => total + p.average * p.count, 0) / count : null;
  const convert = value => metric === 'temp' ? temp.convert(value) : value;
  const unit = metric === 'temp' ? temp.unit : METRICS[metric].unit;
  const byTime = new Map(points.map(point => [Date.parse(point.start), point]));
  const hourly = bucket === 'hour';
  const series = Array.from({ length: hourly ? 24 : days }, (_, index) => {
    const time = Date.parse(from) + index * (hourly ? 3600000 : day);
    const observation = byTime.get(time);
    const label = hourly ? new Date(time).toISOString().slice(11, 16) : utcDate(time).slice(5);
    return { label, v: observation ? convert(observation.average) : null };
  });

  return (
    <section className="mt-5 border-t border-line pt-4" aria-label="Stored history">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Stored history</h3>
        <button type="button" className="btn-secondary btn-sm" onClick={() => setRevision(n => n + 1)}>Refresh history</button>
      </div>
      <p className="mb-3 mt-1 text-xs text-ink-muted">Simulated {hourly ? 'hourly' : 'daily'} averages · UTC</p>
      <label className="label" htmlFor="history-sensor">Sensor and metric</label>
      <select id="history-sensor" className="input" value={sensor.id} onChange={e => setSelection(e.target.value)}>
        {sensors.map(item => <option key={item.id} value={item.id}>
          {item.label} · {METRICS[primary[item.group]].label}{item.enabled ? '' : ' (paused)'}
        </option>)}
      </select>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <div>
          <label className="label" htmlFor="history-days">Period</label>
          <select id="history-days" className="input" value={days} onChange={e => setDays(Number(e.target.value))}>
            {[1, 7, 14, 30, 90].map(n => <option key={n} value={n}>{n} {n === 1 ? 'day' : 'days'}</option>)}
          </select>
        </div>
        <div className="min-w-0">
          <label className="label" htmlFor="history-to">Ending on</label>
          <input id="history-to" type="date" className="input min-w-0" value={to}
            min={utcDate(Date.now() - 189 * day)} max={utcDate(Date.now())}
            onChange={e => { if (e.target.validity.valid) setEnd(e.target.value); }} />
        </div>
      </div>
      <p role="status" className="mt-3 text-xs text-ink-muted">
        {!current ? 'Loading history…' : current.error || (count
          ? count + (count === 1 ? ' sample' : ' samples') + ' · Mean ' + fmtNum(convert(average), METRICS[metric].decimals) + ' ' + unit
          : 'No stored samples in this period.')}
      </p>
      {count > 0 && (
        <div className="mt-2 h-28">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={series} margin={{ top: 6, right: 10, left: 10, bottom: 0 }}>
              <XAxis dataKey="label" tick={{ fontSize: 10 }} minTickGap={18} />
              <YAxis hide domain={['dataMin - 2', 'dataMax + 2']} />
              <Tooltip content={<ChartTooltip units={{ v: unit }} />} />
              <Area type="linear" dataKey="v" name={METRICS[metric].label} stroke="#2F7D59" fill="#2F7D59"
                fillOpacity={0.12} strokeWidth={1.8} dot={{ r: 2 }} connectNulls={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
