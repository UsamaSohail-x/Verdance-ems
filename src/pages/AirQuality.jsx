import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, LabelList, Line, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Factory, Info } from 'lucide-react';
import PageHeader, { BannerControls } from '../components/PageHeader';
import ChartCard, { AXIS, ChartTooltip, GRID, Legend } from '../components/ChartCard';
import StationFilter from '../components/StationFilter';
import DateRangePicker from '../components/DateRangePicker';
import AqiScale from '../components/AqiScale';
import Gauge from '../components/Gauge';
import DataTable from '../components/DataTable';
import StatusBadge from '../components/StatusBadge';
import { NoData } from '../components/Feedback';
import { useApp } from '../context/AppContext';
import { autoBucket, buildSeries, lastUpdate, latestReading, rangeLabel, reportingStations, stationsFor, summarize } from '../data/environmentalData';
import { STATUS_META } from '../data/monitoringStations';
import { AQI_BANDS, METRICS, aqiBand } from '../utils/metrics';
import { fmtNum, timeAgo } from '../utils/format';
import { useDocumentTitle } from '../utils/hooks';

const POLLUTANTS = ['pm25', 'pm10', 'no2', 'so2', 'o3', 'co2'];

function mean(list, key) {
  const v = list.map((r) => r?.[key]).filter((x) => x != null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

export default function AirQuality() {
  useDocumentTitle('Air Quality');
  const { stations, range } = useApp();
  const [stationId, setStationId] = useState('all');
  const airStations = stationsFor(stations, 'air');
  const scope = stationId === 'all' ? airStations : airStations.filter((s) => s.id === stationId);
  const scopeName = stationId === 'all' ? 'Network average' : scope[0]?.name;

  const latest = useMemo(() => reportingStations(scope).map(latestReading).filter(Boolean), [scope]);
  const current = useMemo(() => Object.fromEntries(['aqi', ...POLLUTANTS].map((k) => [k, mean(latest, k)])), [latest]);
  const band = aqiBand(current.aqi == null ? null : Math.round(current.aqi));

  const history = useMemo(() => buildSeries(scope, ['aqi', 'pm25', 'pm10'], range, autoBucket(range)), [scope, range]);
  const peakAqi = Math.max(0, ...history.map((h) => h.aqi ?? 0));

  const comparison = useMemo(
    () =>
      POLLUTANTS.filter((p) => METRICS[p].limit).map((p) => {
        const s = summarize(scope, p, range);
        return { key: p, name: METRICS[p].label, avg: s.avg, max: s.max, pct: s.avg == null ? null : (s.avg / METRICS[p].limit) * 100, limit: METRICS[p].limit };
      }),
    [scope, range],
  );

  const stationRows = airStations.map((s) => ({ ...s, r: latestReading(s) ?? {}, updated: lastUpdate(s), avg: summarize([s], 'aqi', range).avg }));

  const columns = [
    {
      key: 'name',
      label: 'Station',
      render: (s) => (
        <Link to={`/locations/${s.id}`} className="hover:text-forest">
          <span className="block font-medium text-ink">{s.name}</span>
          <span className="block text-[11.5px] text-ink-muted">{s.setting}</span>
        </Link>
      ),
    },
    { key: 'status', label: 'Status', sortValue: (s) => s.status, render: (s) => <StatusBadge tone={STATUS_META[s.status].tone}>{STATUS_META[s.status].label}</StatusBadge> },
    {
      key: 'aqi',
      label: 'AQI now',
      align: 'right',
      sortValue: (s) => s.r.aqi,
      render: (s) => (s.r.aqi != null && s.status !== 'offline' ? <span className="font-semibold" style={{ color: aqiBand(s.r.aqi).color }}>{s.r.aqi}</span> : '–'),
    },
    { key: 'avg', label: 'Period avg.', align: 'right', render: (s) => fmtNum(s.avg) },
    ...['pm25', 'pm10', 'no2', 'o3'].map((k) => ({ key: k, label: `${METRICS[k].label} (µg/m³)`, align: 'right', sortValue: (s) => s.r[k], render: (s) => (s.status === 'offline' ? '–' : fmtNum(s.r[k], 1)) })),
    { key: 'updated', label: 'Updated', align: 'right', sortValue: (s) => s.updated, render: (s) => (s.updated ? timeAgo(s.updated) : 'Never') },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Air quality"
        title="Air quality monitoring"
        description="Particulates, gases and the US EPA Air Quality Index across urban, roadside and industrial sites."
        image="/images/air.jpg"
        imageAlt="Smoke rising from industrial chimneys beside a harbour"
        actions={
          <BannerControls>
            <StationFilter stations={airStations} value={stationId} onChange={setStationId} />
            <DateRangePicker />
          </BannerControls>
        }
      />

      <section className="grid gap-4 xl:grid-cols-[380px_1fr]">
        <div className="card p-5">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="card-title">Current AQI</h2>
              <p className="card-sub">{scopeName} · latest hourly reading</p>
            </div>
            {band && <StatusBadge tone={band.tone}>{band.short}</StatusBadge>}
          </div>
          {current.aqi == null ? (
            <div className="mt-4">
              <NoData message="This station has no recent air readings" />
            </div>
          ) : (
            <>
              <div className="mx-auto mt-2 flex flex-col items-center">
                <Gauge value={current.aqi} max={300} bands={AQI_BANDS.slice(0, 5)} label="Air Quality Index" />
                <div className="-mt-1 text-center">
                  <p className="num font-display text-[40px] font-semibold leading-none tracking-tight">{fmtNum(current.aqi)}</p>
                  <p className="mt-1 text-[13px] font-semibold" style={{ color: band.color }}>
                    {band.label}
                  </p>
                </div>
              </div>
              <p className="mt-3 rounded-lg bg-sage-mist px-3 py-2.5 text-[12.5px] leading-relaxed text-ink-soft">{band.advice}</p>
            </>
          )}
          <div className="mt-5">
            <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-wide text-ink-muted">AQI scale (US EPA)</p>
            <AqiScale value={current.aqi} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {POLLUTANTS.map((p) => {
            const m = METRICS[p];
            const v = current[p];
            const pct = m.limit && v != null ? (v / m.limit) * 100 : null;
            const tone = pct == null ? null : pct <= 75 ? '#299764' : pct <= 100 ? '#E4A23A' : pct <= 150 ? '#E58B35' : '#D9534F';
            return (
              <div key={p} className="card card-hover flex flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-display text-[15px] font-semibold">{m.label}</p>
                    <p className="text-[11.5px] text-ink-muted">{m.long}</p>
                  </div>
                  {pct != null && (
                    <span className="num rounded-md px-1.5 py-0.5 text-[11px] font-semibold" style={{ color: tone, background: `${tone}1A` }}>
                      {fmtNum(pct)}%
                    </span>
                  )}
                </div>
                <p className="num mt-4 flex items-baseline gap-1">
                  <span className="font-display text-[26px] font-semibold leading-none">{fmtNum(v, m.decimals)}</span>
                  <span className="text-[12.5px] text-ink-muted">{m.unit}</span>
                </p>
                <div className="mt-auto pt-4">
                  {m.limit ? (
                    <>
                      <div className="h-1.5 overflow-hidden rounded-full bg-line">
                        <div className="h-full rounded-full" style={{ width: `${Math.min(100, pct ?? 0)}%`, background: tone }} />
                      </div>
                      <p className="mt-1.5 text-[11.5px] text-ink-muted">
                        {m.limitLabel}: {m.limit} {m.unit}
                      </p>
                    </>
                  ) : (
                    <p className="text-[11.5px] text-ink-muted">Outdoor background is roughly 420 ppm. Indicator of combustion near the sensor.</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <ChartCard className="lg:col-span-2" title="Historical AQI" subtitle={`${scopeName} · ${rangeLabel(range)} · peak ${fmtNum(peakAqi)}`}>
          {history.length === 0 ? (
            <NoData />
          ) : (
            <>
              <Legend items={[{ label: 'AQI', color: '#174D3A', line: true }, { label: 'PM2.5 (µg/m³)', color: '#91BFA5' }, { label: 'PM10 (µg/m³)', color: '#E4A23A', line: true }]} />
              <ResponsiveContainer width="100%" height={300}>
                <ComposedChart data={history} margin={{ top: 10, right: 8, left: -14, bottom: 0 }}>
                  <defs>
                    <linearGradient id="pmFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#91BFA5" stopOpacity={0.45} />
                      <stop offset="100%" stopColor="#91BFA5" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <ReferenceArea y1={0} y2={50} fill="#299764" fillOpacity={0.05} />
                  <ReferenceArea y1={50} y2={100} fill="#E4A23A" fillOpacity={0.06} />
                  <ReferenceArea y1={100} y2={150} fill="#E58B35" fillOpacity={0.06} />
                  <CartesianGrid {...GRID} />
                  <XAxis dataKey="label" {...AXIS} minTickGap={24} />
                  <YAxis {...AXIS} domain={[0, (max) => Math.max(110, Math.ceil(max / 25) * 25)]} />
                  <Tooltip content={<ChartTooltip units={{ pm25: 'µg/m³', pm10: 'µg/m³' }} decimals={{ aqi: 0 }} />} />
                  <Area type="monotone" dataKey="pm25" name="PM2.5" stroke="#91BFA5" strokeWidth={1.5} fill="url(#pmFill)" connectNulls />
                  <Line type="monotone" dataKey="pm10" name="PM10" stroke="#E4A23A" strokeWidth={1.4} dot={false} strokeDasharray="4 3" connectNulls />
                  <Line type="monotone" dataKey="aqi" name="AQI" stroke="#174D3A" strokeWidth={2.2} dot={false} activeDot={{ r: 4 }} connectNulls />
                </ComposedChart>
              </ResponsiveContainer>
            </>
          )}
        </ChartCard>

        <ChartCard title="Pollutants against WHO guidelines" subtitle="Period average as a share of the guideline value">
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={comparison} layout="vertical" margin={{ top: 6, right: 40, left: 4, bottom: 0 }}>
              <CartesianGrid stroke="#E9EEEA" horizontal={false} />
              <XAxis type="number" {...AXIS} domain={[0, (max) => Math.max(120, Math.ceil(max / 20) * 20)]} unit="%" />
              <YAxis type="category" dataKey="name" {...AXIS} width={48} />
              <Tooltip
                cursor={{ fill: '#F1F6F2' }}
                content={({ active, payload }) =>
                  active && payload?.length ? (
                    <div className="rounded-lg border border-line bg-white px-3 py-2 text-[12.5px] shadow-pop">
                      <p className="font-semibold">{payload[0].payload.name}</p>
                      <p className="text-ink-soft">
                        Average {fmtNum(payload[0].payload.avg, 1)} µg/m³ · guideline {payload[0].payload.limit} µg/m³
                      </p>
                      <p className="text-ink-soft">Highest {fmtNum(payload[0].payload.max, 1)} µg/m³</p>
                    </div>
                  ) : null
                }
              />
              <Bar dataKey="pct" radius={[0, 4, 4, 0]} maxBarSize={20}>
                {comparison.map((c) => (
                  <Cell key={c.key} fill={c.pct <= 75 ? '#2F7D59' : c.pct <= 100 ? '#E4A23A' : '#D9534F'} />
                ))}
                <LabelList dataKey="pct" position="right" formatter={(v) => (v == null ? '' : `${Math.round(v)}%`)} style={{ fontSize: 11, fill: '#3C4A42' }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <p className="flex items-start gap-1.5 px-2 text-[11.5px] leading-relaxed text-ink-muted">
            <Info size={13} className="mt-0.5 shrink-0" />
            Guidelines are the WHO 2021 air quality guideline levels. Averaging periods are simplified for this prototype.
          </p>
        </ChartCard>
      </section>

      <ChartCard
        title="Air monitoring stations"
        subtitle="Station names link to the full station record"
        actions={
          <span className="flex items-center gap-1.5 text-[12px] text-ink-muted">
            <Factory size={14} /> {airStations.length} stations measure air quality
          </span>
        }
        bodyClassName="!px-0 !pb-0"
      >
        <DataTable columns={columns} rows={stationRows} initialSort={{ key: 'aqi', dir: 'desc' }} caption="Air quality stations and latest readings" />
      </ChartCard>
    </div>
  );
}
