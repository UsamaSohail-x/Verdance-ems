import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowRight, AudioLines, Droplets, Radio, Thermometer, Waves, Wind } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, LineChart, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import MetricCard from '../components/MetricCard';
import ChartCard, { AXIS, ChartTooltip, GRID, Legend } from '../components/ChartCard';
import MapView, { MapLegend } from '../components/MapView';
import AlertItem from '../components/AlertItem';
import DataTable from '../components/DataTable';
import StatusBadge, { DemoTag } from '../components/StatusBadge';
import DateRangePicker from '../components/DateRangePicker';
import Segmented from '../components/Segmented';
import { NoData } from '../components/Feedback';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { comparisonLabel, useNetworkMetric } from '../utils/useMetrics';
import { autoBucket, buildSeries, dailySeries, hourlySeries, lastUpdate, latestReading, rangeLabel, resolveRange, stationsFor } from '../data/environmentalData';
import { STATUS_META, PARAMETER_GROUPS } from '../data/monitoringStations';
import { AQI_BANDS, aqiBand, humidityBand, noiseBand, tempBand, wqiBand } from '../utils/metrics';
import { fmtDateTime, fmtNum, timeAgo } from '../utils/format';
import { useDocumentTitle } from '../utils/hooks';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

const TREND_TABS = [
  { value: 'air', label: 'Air' },
  { value: 'climate', label: 'Climate' },
  { value: 'water', label: 'Water' },
  { value: 'noise', label: 'Noise' },
];

function TrendChart({ tab }) {
  const { stations, range, temp } = useApp();
  const bucket = autoBucket(range);
  const data = useMemo(() => {
    const metrics = { air: ['aqi', 'pm25', 'no2'], climate: ['temp', 'humidity'], water: ['wqi', 'do', 'turbidity'], noise: ['noise', 'noisePeak'] }[tab];
    const rows = buildSeries(stationsFor(stations, tab), metrics, range, bucket);
    return tab === 'climate' ? rows.map((r) => ({ ...r, temp: temp.convert(r.temp) })) : rows;
  }, [stations, range, tab, bucket, temp]);

  if (!data.length) return <NoData />;
  const common = { data, margin: { top: 10, right: 8, left: -14, bottom: 0 } };

  if (tab === 'air') {
    return (
      <>
        <Legend items={[{ label: 'AQI', color: '#174D3A' }, { label: 'PM2.5 (µg/m³)', color: '#91BFA5' }, { label: 'NO₂ (µg/m³)', color: '#E4A23A', line: true }]} />
        <ResponsiveContainer width="100%" height={290}>
          <ComposedChart {...common}>
            <defs>
              <linearGradient id="aqiFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#174D3A" stopOpacity={0.18} />
                <stop offset="100%" stopColor="#174D3A" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="label" {...AXIS} minTickGap={24} />
            <YAxis {...AXIS} />
            <Tooltip content={<ChartTooltip units={{ pm25: 'µg/m³', no2: 'µg/m³' }} decimals={{ aqi: 0 }} />} />
            <Area type="monotone" dataKey="aqi" name="AQI" stroke="#174D3A" strokeWidth={2} fill="url(#aqiFill)" connectNulls />
            <Area type="monotone" dataKey="pm25" name="PM2.5" stroke="#91BFA5" strokeWidth={1.6} fill="transparent" connectNulls />
            <Line type="monotone" dataKey="no2" name="NO₂" stroke="#E4A23A" strokeWidth={1.6} dot={false} connectNulls />
          </ComposedChart>
        </ResponsiveContainer>
      </>
    );
  }
  if (tab === 'climate') {
    return (
      <>
        <Legend items={[{ label: `Temperature (${temp.unit})`, color: '#E58B35', line: true }, { label: 'Relative humidity (%)', color: '#4C8BCB' }]} />
        <ResponsiveContainer width="100%" height={290}>
          <ComposedChart {...common} margin={{ top: 10, right: -10, left: -14, bottom: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="label" {...AXIS} minTickGap={24} />
            <YAxis yAxisId="t" {...AXIS} />
            <YAxis yAxisId="h" orientation="right" domain={[40, 100]} {...AXIS} />
            <Tooltip content={<ChartTooltip units={{ temp: temp.unit, humidity: '%' }} decimals={{ humidity: 0 }} />} />
            <Bar yAxisId="h" dataKey="humidity" name="Humidity" fill="#4C8BCB" fillOpacity={0.22} radius={[3, 3, 0, 0]} maxBarSize={18} />
            <Line yAxisId="t" type="monotone" dataKey="temp" name="Temperature" stroke="#E58B35" strokeWidth={2} dot={false} connectNulls />
          </ComposedChart>
        </ResponsiveContainer>
      </>
    );
  }
  if (tab === 'water') {
    return (
      <>
        <Legend items={[{ label: 'WQI (0–100)', color: '#2F7D59' }, { label: 'Dissolved oxygen (mg/L)', color: '#4C8BCB', line: true }, { label: 'Turbidity (NTU)', color: '#E4A23A', line: true }]} />
        <ResponsiveContainer width="100%" height={290}>
          <ComposedChart {...common}>
            <defs>
              <linearGradient id="wqiFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2F7D59" stopOpacity={0.2} />
                <stop offset="100%" stopColor="#2F7D59" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="label" {...AXIS} minTickGap={24} />
            <YAxis {...AXIS} domain={[0, 100]} />
            <Tooltip content={<ChartTooltip units={{ do: 'mg/L', turbidity: 'NTU' }} decimals={{ wqi: 0 }} />} />
            <Area type="monotone" dataKey="wqi" name="WQI" stroke="#2F7D59" strokeWidth={2} fill="url(#wqiFill)" connectNulls />
            <Line type="monotone" dataKey="do" name="Dissolved O₂" stroke="#4C8BCB" strokeWidth={1.6} dot={false} connectNulls />
            <Line type="monotone" dataKey="turbidity" name="Turbidity" stroke="#E4A23A" strokeWidth={1.6} dot={false} connectNulls />
          </ComposedChart>
        </ResponsiveContainer>
      </>
    );
  }
  return (
    <>
      <Legend items={[{ label: 'LAeq (dB(A))', color: '#174D3A', line: true }, { label: 'LAmax (dB(A))', color: '#A5C6AD', line: true }, { label: '70 dB(A) threshold', color: '#D9534F', line: true }]} />
      <ResponsiveContainer width="100%" height={290}>
        <LineChart {...common}>
          <CartesianGrid {...GRID} />
          <XAxis dataKey="label" {...AXIS} minTickGap={24} />
          <YAxis {...AXIS} domain={[40, 100]} />
          <Tooltip content={<ChartTooltip units={{ noise: 'dB(A)', noisePeak: 'dB(A)' }} />} />
          <ReferenceLine y={70} stroke="#D9534F" strokeDasharray="4 4" />
          <Line type="monotone" dataKey="noisePeak" name="LAmax" stroke="#A5C6AD" strokeWidth={1.6} dot={false} connectNulls />
          <Line type="monotone" dataKey="noise" name="LAeq" stroke="#174D3A" strokeWidth={2} dot={false} connectNulls />
        </LineChart>
      </ResponsiveContainer>
    </>
  );
}

function AqiDistribution() {
  const { stations, range } = useApp();
  const data = useMemo(() => {
    const { start, end, hourly } = resolveRange(range);
    const counts = AQI_BANDS.map((b) => ({ name: b.label, color: b.color, value: 0 }));
    stationsFor(stations, 'air').forEach((st) => {
      const rows = hourly ? hourlySeries(st).slice(24) : dailySeries(st).filter((r) => r.ts >= start.getTime() && r.ts <= end.getTime());
      rows.forEach((r) => {
        if (r.aqi == null) return;
        counts[AQI_BANDS.indexOf(aqiBand(r.aqi))].value += 1;
      });
    });
    return counts.filter((c) => c.value > 0);
  }, [stations, range]);
  const total = data.reduce((a, b) => a + b.value, 0);
  const good = data.find((d) => d.name === 'Good')?.value ?? 0;
  const unit = range.preset === '24h' ? 'station-hours' : 'station-days';

  return (
    <ChartCard title="Air quality distribution" subtitle={`Share of ${unit} in each AQI band`}>
      {total === 0 ? (
        <NoData />
      ) : (
        <div className="flex h-full flex-col">
          <div className="relative mx-auto h-[200px] w-full max-w-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="94%" paddingAngle={1.5} stroke="none" startAngle={90} endAngle={-270}>
                  {data.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip
                  content={({ active, payload }) =>
                    active && payload?.length ? (
                      <div className="rounded-lg border border-line bg-white px-3 py-2 text-[12.5px] shadow-pop">
                        <span className="font-semibold">{payload[0].name}</span>: {payload[0].value} {unit} ({fmtNum((payload[0].value / total) * 100, 0)}%)
                      </div>
                    ) : null
                  }
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="num font-display text-[26px] font-semibold leading-none">{fmtNum((good / total) * 100, 0)}%</span>
              <span className="mt-1 text-[11.5px] text-ink-muted">rated Good</span>
            </div>
          </div>
          <ul className="mt-4 space-y-2 px-2">
            {data.map((d) => (
              <li key={d.name} className="flex items-center gap-2 text-[12.5px]">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: d.color }} />
                <span className="flex-1 text-ink-soft">{d.name}</span>
                <span className="num font-medium">{fmtNum((d.value / total) * 100, 1)}%</span>
                <span className="num w-10 text-right text-ink-muted">{d.value}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </ChartCard>
  );
}

function StationStatus() {
  const { stations } = useApp();
  const counts = ['active', 'maintenance', 'offline'].map((s) => ({ status: s, count: stations.filter((x) => x.status === s).length }));
  const total = stations.length || 1;
  const attention = stations.filter((s) => s.status !== 'active');
  const colors = { active: '#299764', maintenance: '#E4A23A', offline: '#D9534F' };

  return (
    <ChartCard title="Monitoring station status" subtitle={`${stations.length} stations in the network`} actions={<Link to="/locations" className="btn-ghost btn-sm">Manage</Link>}>
      <div className="px-2">
        <div className="flex h-2.5 overflow-hidden rounded-full bg-line">
          {counts.map((c) => (
            <div key={c.status} style={{ width: `${(c.count / total) * 100}%`, background: colors[c.status] }} />
          ))}
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-2">
          {counts.map((c) => (
            <div key={c.status} className="rounded-lg border border-line px-3 py-2.5">
              <dt className="flex items-center gap-1.5 text-[12px] text-ink-muted">
                <span className="h-2 w-2 rounded-full" style={{ background: colors[c.status] }} />
                {STATUS_META[c.status].label}
              </dt>
              <dd className="num mt-1 font-display text-[22px] font-semibold leading-none">{c.count}</dd>
            </div>
          ))}
        </dl>
        <p className="mb-2 mt-5 text-[11.5px] font-semibold uppercase tracking-wide text-ink-muted">Needs attention</p>
        {attention.length === 0 ? (
          <p className="text-[13px] text-ink-muted">{stations.length ? 'Every station is online.' : 'No stations have been added.'}</p>
        ) : (
          <ul className="divide-y divide-line rounded-lg border border-line">
            {attention.map((s) => (
              <li key={s.id}>
                <Link to={`/locations/${s.id}`} className="flex items-center justify-between gap-3 px-3 py-2.5 hover:bg-sage-mist/60">
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-medium text-ink">{s.name}</span>
                    <span className="block truncate text-[11.5px] text-ink-muted">{s.note ?? s.id}</span>
                  </span>
                  <StatusBadge tone={STATUS_META[s.status].tone}>{STATUS_META[s.status].label}</StatusBadge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </ChartCard>
  );
}

function RecentReadings() {
  const { stations, temp } = useApp();
  const rows = stations.map((s) => {
    const r = latestReading(s) ?? {};
    return { ...s, r, updated: lastUpdate(s) };
  });
  const columns = [
    {
      key: 'name',
      label: 'Station',
      render: (s) => (
        <Link to={`/locations/${s.id}`} className="block hover:text-forest">
          <span className="block font-medium text-ink">{s.name}</span>
          <span className="block text-[11.5px] text-ink-muted">{s.id}</span>
        </Link>
      ),
    },
    { key: 'status', label: 'Status', render: (s) => <StatusBadge tone={STATUS_META[s.status].tone}>{STATUS_META[s.status].label}</StatusBadge>, sortValue: (s) => s.status },
    { key: 'aqi', label: 'AQI', align: 'right', sortValue: (s) => s.r.aqi, render: (s) => (s.r.aqi != null ? <span style={{ color: aqiBand(s.r.aqi).color }} className="font-semibold">{s.r.aqi}</span> : '–') },
    { key: 'pm25', label: 'PM2.5', align: 'right', sortValue: (s) => s.r.pm25, render: (s) => fmtNum(s.r.pm25, 1) },
    { key: 'temp', label: `Temp (${temp.unit})`, align: 'right', sortValue: (s) => s.r.temp, render: (s) => temp.format(s.r.temp) },
    { key: 'humidity', label: 'RH (%)', align: 'right', sortValue: (s) => s.r.humidity, render: (s) => fmtNum(s.r.humidity) },
    { key: 'wqi', label: 'WQI', align: 'right', sortValue: (s) => s.r.wqi, render: (s) => fmtNum(s.r.wqi) },
    { key: 'noise', label: 'dB(A)', align: 'right', sortValue: (s) => s.r.noise, render: (s) => fmtNum(s.r.noise, 1) },
    { key: 'updated', label: 'Updated', align: 'right', sortValue: (s) => s.updated, render: (s) => (s.updated ? timeAgo(s.updated) : 'Never') },
  ];
  return (
    <ChartCard title="Recent environmental readings" subtitle="Simulated server readings. A dash indicates no current sample. Dashboard trends use browser previews." className="lg:col-span-2" bodyClassName="!px-0 !pb-0">
      <DataTable columns={columns} rows={rows} initialSort={{ key: 'updated', dir: 'desc' }} pageSize={7} caption="Latest reading at each monitoring station" />
    </ChartCard>
  );
}

export default function Dashboard() {
  useDocumentTitle('Overview');
  const { user } = useAuth();
  const { stations, alerts, range, temp, streamStatus } = useApp();
  const [tab, setTab] = useState('air');
  const [selected, setSelected] = useState(null);
  const cmp = comparisonLabel(range);

  const aqi = useNetworkMetric('aqi', 'air');
  const t = useNetworkMetric('temp', 'climate');
  const rh = useNetworkMetric('humidity', 'climate');
  const wqi = useNetworkMetric('wqi', 'water');
  const noise = useNetworkMetric('noise', 'noise');

  const online = stations.filter((s) => s.status === 'active').length;
  const latestTs = stations.reduce((latest, s) => Math.max(latest, lastUpdate(s) ?? 0), 0);
  const recentAlerts = [...alerts].sort((a, b) => b.time - a.time).slice(0, 6);
  const pendingCritical = alerts.filter((a) => a.severity === 'critical' && a.open && !a.acknowledgedAt).length;

  return (
    <div className="space-y-5">
      {/* Row 1: welcome and status */}
      <section className="card grid overflow-hidden lg:grid-cols-[1fr_340px]">
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <DemoTag />
            <span className="text-[12px] text-ink-muted">Showing {rangeLabel(range).toLowerCase()}</span>
          </div>
          <h1 className="mt-3 text-[22px] font-semibold sm:text-[24px]">
            {greeting()}, {user?.name?.split(' ')[0]}
          </h1>
          <p className="mt-1.5 max-w-2xl text-[13.5px] leading-relaxed text-ink-muted">
            Air, water, climate and noise readings from {stations.length} stations across Greater Manchester.
            {pendingCritical > 0 ? ` ${pendingCritical} critical alert${pendingCritical > 1 ? 's need' : ' needs'} review.` : ' No critical alerts awaiting acknowledgement.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-good opacity-50" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-good" />
              </span>
              <span className="text-[13px]">
                <span className="font-semibold">{online}</span> of {stations.length} stations online
              </span>
            </div>
            <div className="flex items-center gap-2 text-[13px] text-ink-muted">
              <Activity size={15} />
              <span className={streamStatus === 'live' ? 'font-semibold text-forest' : 'text-ink-muted'}>
                {{ live: 'WebSocket live', connecting: 'Connecting', waiting: 'Waiting for data', reconnecting: 'Reconnecting' }[streamStatus]}
              </span>
              Server sample {latestTs ? `${fmtDateTime(latestTs) + ':' + String(new Date(latestTs).getSeconds()).padStart(2, '0')} (${timeAgo(latestTs)})` : 'unavailable'}
            </div>
            <DateRangePicker align="left" />
          </div>
        </div>
        <div className="relative hidden min-h-[180px] lg:block">
          <img src="/images/overview.jpg" alt="Aerial view of a dense conifer forest" className="absolute inset-0 h-full w-full object-cover" loading="eager" />
          <div className="absolute inset-0 bg-gradient-to-r from-white via-white/10 to-transparent" />
          <div className="absolute bottom-3 right-3 rounded-lg bg-forest-deep/80 px-3 py-2 text-white backdrop-blur-sm">
            <p className="text-[11px] text-sage">Network coverage</p>
            <p className="text-[13px] font-semibold">4 parameter groups · {stations.length} sites</p>
          </div>
        </div>
      </section>

      {/* Row 2: KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-label="Key environmental indicators">
        <MetricCard icon={Wind} label="Air quality (AQI)" value={aqi.avg} status={aqiBand(aqi.avg) && { label: aqiBand(aqi.avg).short, tone: aqiBand(aqi.avg).tone }} change={aqi.change} better="down" comparison={cmp} spark={aqi.spark} color="#174D3A" to="/air-quality" />
        <MetricCard icon={Thermometer} label="Temperature" value={temp.convert(t.avg)} unit={temp.unit} decimals={1} status={tempBand(t.avg)} change={temp.delta(t.absChange)} changeSuffix={temp.unit} better="none" comparison={cmp} spark={t.spark} color="#E58B35" to="/temperature-humidity" />
        <MetricCard icon={Droplets} label="Humidity" value={rh.avg} unit="%" status={humidityBand(rh.avg)} change={rh.absChange} changeSuffix=" pts" better="none" comparison={cmp} spark={rh.spark} color="#4C8BCB" to="/temperature-humidity" />
        <MetricCard icon={Waves} label="Water quality" value={wqi.avg} status={wqiBand(wqi.avg) && { label: wqiBand(wqi.avg).label, tone: wqiBand(wqi.avg).tone }} change={wqi.change} better="up" comparison={cmp} spark={wqi.spark} color="#2F7D59" to="/water-quality" />
        <MetricCard icon={AudioLines} label="Noise level" value={noise.avg} unit="dB(A)" decimals={1} status={noiseBand(noise.avg) && { label: noiseBand(noise.avg).label, tone: noiseBand(noise.avg).tone }} change={noise.absChange} changeSuffix=" dB" better="down" comparison={cmp} spark={noise.spark} color="#78857D" to="/noise" />
      </section>

      {/* Row 3: trends + distribution */}
      <section className="grid gap-4 lg:grid-cols-3">
        <ChartCard
          className="lg:col-span-2"
          title="Environmental trends"
          subtitle={`Network average across reporting stations · ${rangeLabel(range)}`}
          actions={<Segmented value={tab} onChange={setTab} options={TREND_TABS} size="sm" label="Trend parameter" />}
        >
          <TrendChart tab={tab} />
        </ChartCard>
        <AqiDistribution />
      </section>

      {/* Row 4: map + alerts */}
      <section className="grid gap-4 lg:grid-cols-3">
        <ChartCard
          className="lg:col-span-2"
          title="Monitoring locations"
          subtitle="Select a marker for the latest reading"
          actions={
            <Link to="/locations" className="btn-ghost btn-sm">
              Open map <ArrowRight size={14} />
            </Link>
          }
          footer={<MapLegend />}
        >
          <div className="px-2">
            <MapView stations={stations} selectedId={selected} onSelect={setSelected} height={340} />
          </div>
        </ChartCard>
        <ChartCard
          title="Recent alerts"
          subtitle={`${alerts.filter((a) => !a.read).length} unread`}
          actions={
            <Link to="/alerts" className="btn-ghost btn-sm">
              View all
            </Link>
          }
          bodyClassName="!px-0 !pb-0"
        >
          <ul className="divide-y divide-line">
            {!recentAlerts.length && <li className="px-5 py-4 text-sm text-ink-muted">No stored alerts to show.</li>}
            {recentAlerts.map((a) => (
              <AlertItem key={a.id} alert={a} compact />
            ))}
          </ul>
        </ChartCard>
      </section>

      {/* Row 5: station status + readings */}
      <section className="grid gap-4 lg:grid-cols-3">
        <StationStatus />
        <RecentReadings />
      </section>
    </div>
  );
}
