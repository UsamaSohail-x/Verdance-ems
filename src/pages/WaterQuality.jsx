import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Droplets, FlaskConical, Gauge as GaugeIcon, Thermometer, Waves, Wind } from 'lucide-react';
import PageHeader, { BannerControls } from '../components/PageHeader';
import ChartCard, { AXIS, ChartTooltip, GRID } from '../components/ChartCard';
import StationFilter from '../components/StationFilter';
import DateRangePicker from '../components/DateRangePicker';
import Segmented from '../components/Segmented';
import DataTable from '../components/DataTable';
import StatusBadge from '../components/StatusBadge';
import { NoData } from '../components/Feedback';
import { useApp } from '../context/AppContext';
import { autoBucket, buildSeries, lastUpdate, latestReading, rangeLabel, reportingStations, stationsFor, summarize } from '../data/environmentalData';
import { STATUS_META } from '../data/monitoringStations';
import { METRICS, WQI_BANDS, phBand, wqiBand } from '../utils/metrics';
import { fmtNum, pctChange, timeAgo } from '../utils/format';
import { useDocumentTitle } from '../utils/hooks';
import { comparisonLabel } from '../utils/useMetrics';
import { previousRange } from '../data/environmentalData';

// Indicative ranges for healthy surface water, used for status chips.
const CHECKS = {
  ph: (v) => (v >= 6.5 && v <= 8.5 ? 'good' : 'critical'),
  do: (v) => (v >= 8 ? 'good' : v >= 6 ? 'moderate' : 'critical'),
  turbidity: (v) => (v <= 10 ? 'good' : v <= 25 ? 'moderate' : 'critical'),
  tds: (v) => (v <= 300 ? 'good' : v <= 500 ? 'moderate' : 'critical'),
  waterTemp: (v) => (v <= 20 ? 'good' : v <= 25 ? 'moderate' : 'critical'),
};
const CHECK_LABEL = { good: 'Normal', moderate: 'Watch', critical: 'Exceeds' };

const PARAMS = [
  { key: 'wqi', icon: Waves, guide: '0–100 index. 70 or above is good.' },
  { key: 'ph', icon: FlaskConical, guide: 'Target 6.5 to 8.5' },
  { key: 'do', icon: Wind, guide: 'Healthy rivers stay above 8 mg/L' },
  { key: 'turbidity', icon: Droplets, guide: 'Clear water is below 10 NTU' },
  { key: 'waterTemp', icon: Thermometer, guide: 'Seasonal. Concern above 20 °C' },
  { key: 'tds', icon: GaugeIcon, guide: 'Freshwater usually below 500 mg/L' },
];

const CHART_OPTIONS = [
  { value: 'wqi', label: 'WQI' },
  { value: 'ph', label: 'pH' },
  { value: 'do', label: 'DO' },
  { value: 'turbidity', label: 'Turbidity' },
  { value: 'tds', label: 'TDS' },
];

const REF_LINES = { ph: [6.5, 8.5], do: [8], turbidity: [10], tds: [500], wqi: [70] };

function mean(list, key) {
  const v = list.map((r) => r?.[key]).filter((x) => x != null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

export default function WaterQuality() {
  useDocumentTitle('Water Quality');
  const { stations, range, temp } = useApp();
  const [stationId, setStationId] = useState('all');
  const [param, setParam] = useState('wqi');
  const waterStations = stationsFor(stations, 'water');
  const scope = stationId === 'all' ? waterStations : waterStations.filter((s) => s.id === stationId);
  const scopeName = stationId === 'all' ? 'All water stations' : scope[0]?.name;

  const latest = useMemo(() => reportingStations(scope, 'wqi').map(latestReading).filter(Boolean), [scope]);
  const prev = previousRange(range);
  const history = useMemo(() => buildSeries(scope, [param], range, autoBucket(range)), [scope, range, param]);
  const byStation = useMemo(
    () => waterStations.map((s) => ({ id: s.id, name: s.name.replace('River ', '').split(',')[0], wqi: summarize([s], 'wqi', range).avg })).filter((r) => r.wqi != null),
    [waterStations, range],
  );

  const rows = waterStations.map((s) => ({ ...s, r: latestReading(s) ?? {}, updated: lastUpdate(s) }));
  const cell = (s, k, d) => {
    const v = s.r[k];
    if (v == null || s.status === 'offline') return <span className="text-ink-muted">–</span>;
    const tone = CHECKS[k]?.(v);
    const shown = k === 'waterTemp' ? temp.format(v) : fmtNum(v, d);
    return (
      <span className="inline-flex items-center justify-end gap-1.5">
        {shown}
        {tone && <span className={`h-1.5 w-1.5 rounded-full ${tone === 'good' ? 'bg-good' : tone === 'moderate' ? 'bg-moderate' : 'bg-critical'}`} title={CHECK_LABEL[tone]} />}
      </span>
    );
  };

  const columns = [
    {
      key: 'name',
      label: 'Location',
      render: (s) => (
        <Link to={`/locations/${s.id}`} className="hover:text-forest">
          <span className="block font-medium text-ink">{s.name}</span>
          <span className="block text-[11.5px] text-ink-muted">{s.id} · {s.setting}</span>
        </Link>
      ),
    },
    { key: 'status', label: 'Status', sortValue: (s) => s.status, render: (s) => <StatusBadge tone={STATUS_META[s.status].tone}>{STATUS_META[s.status].label}</StatusBadge> },
    {
      key: 'wqi',
      label: 'WQI',
      align: 'right',
      sortValue: (s) => s.r.wqi,
      render: (s) => (s.r.wqi != null && s.status !== 'offline' ? <StatusBadge tone={wqiBand(s.r.wqi).tone}>{s.r.wqi} · {wqiBand(s.r.wqi).label}</StatusBadge> : '–'),
    },
    { key: 'ph', label: 'pH', align: 'right', sortValue: (s) => s.r.ph, render: (s) => cell(s, 'ph', 2) },
    { key: 'do', label: 'DO (mg/L)', align: 'right', sortValue: (s) => s.r.do, render: (s) => cell(s, 'do', 1) },
    { key: 'turbidity', label: 'Turbidity (NTU)', align: 'right', sortValue: (s) => s.r.turbidity, render: (s) => cell(s, 'turbidity', 1) },
    { key: 'waterTemp', label: `Temp (${temp.unit})`, align: 'right', sortValue: (s) => s.r.waterTemp, render: (s) => cell(s, 'waterTemp', 1) },
    { key: 'tds', label: 'TDS (mg/L)', align: 'right', sortValue: (s) => s.r.tds, render: (s) => cell(s, 'tds', 0) },
    { key: 'updated', label: 'Updated', align: 'right', sortValue: (s) => s.updated, render: (s) => (s.updated ? timeAgo(s.updated) : 'Never') },
  ];

  const m = METRICS[param];
  const chartData = param === 'waterTemp' ? history.map((h) => ({ ...h, waterTemp: temp.convert(h.waterTemp) })) : history;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Water quality"
        title="Water quality monitoring"
        description="Continuous sonde readings from rivers, a reservoir and a dock basin, summarised as a 0–100 Water Quality Index."
        image="/images/water.jpg"
        imageAlt="Clear river water running over smooth stones"
        actions={
          <BannerControls>
            <StationFilter stations={waterStations} value={stationId} onChange={setStationId} />
            <DateRangePicker />
          </BannerControls>
        }
      />

      <section className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {PARAMS.map(({ key, icon: Icon, guide }) => {
          const meta = METRICS[key];
          const v = mean(latest, key);
          const tone = key === 'wqi' ? wqiBand(v)?.tone : v != null ? CHECKS[key]?.(v) : null;
          const label = key === 'wqi' ? wqiBand(v)?.label : tone ? CHECK_LABEL[tone] : null;
          const change = pctChange(summarize(scope, key, range).avg, summarize(scope, key, prev).avg);
          const isTemp = key === 'waterTemp';
          return (
            <div key={key} className="card card-hover p-4">
              <div className="flex items-center justify-between">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sage-light text-forest">
                  <Icon size={16} />
                </span>
                {label && <StatusBadge tone={tone}>{label}</StatusBadge>}
              </div>
              <p className="mt-3 text-[12.5px] font-medium text-ink-soft">{meta.long}</p>
              <p className="num mt-1 flex items-baseline gap-1">
                <span className="font-display text-[24px] font-semibold leading-none">{isTemp ? temp.format(v) : fmtNum(v, meta.decimals)}</span>
                <span className="text-[12px] text-ink-muted">{isTemp ? temp.unit : meta.unit}</span>
              </p>
              <p className="mt-2 text-[11.5px] text-ink-muted">{guide}</p>
              <p className="num mt-1 text-[11.5px] text-ink-muted">
                {change == null ? 'No comparison' : `${change > 0 ? '+' : ''}${fmtNum(change, 1)}% ${comparisonLabel(range)}`}
              </p>
            </div>
          );
        })}
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <ChartCard
          className="lg:col-span-2"
          title={`Historical ${m.long.toLowerCase()}`}
          subtitle={`${scopeName} · ${rangeLabel(range)}${m.unit ? ` · ${m.unit}` : ''}`}
          actions={<Segmented value={param} onChange={setParam} options={CHART_OPTIONS} size="sm" label="Water parameter" />}
        >
          {chartData.length === 0 || chartData.every((r) => r[param] == null) ? (
            <NoData message="No water readings for this station and period" />
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={chartData} margin={{ top: 10, right: 28, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="waterFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4C8BCB" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#4C8BCB" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="label" {...AXIS} minTickGap={24} />
                <YAxis {...AXIS} domain={param === 'ph' ? [6, 9] : param === 'wqi' ? [0, 100] : ['auto', 'auto']} />
                <Tooltip content={<ChartTooltip units={{ [param]: m.unit }} decimals={{ [param]: m.decimals }} />} />
                {(REF_LINES[param] ?? []).map((y) => (
                  <ReferenceLine key={y} y={y} stroke="#D9534F" strokeDasharray="4 4" label={{ value: `${y}`, position: 'right', fontSize: 10, fill: '#D9534F' }} />
                ))}
                <Area type="monotone" dataKey={param} name={m.label} stroke="#2F6AA6" strokeWidth={2} fill="url(#waterFill)" activeDot={{ r: 4 }} dot={{ r: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="WQI by location" subtitle={`Average for ${rangeLabel(range).toLowerCase()}`}>
          {byStation.length === 0 ? (
            <NoData />
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={byStation} layout="vertical" margin={{ top: 4, right: 36, left: 4, bottom: 0 }}>
                <CartesianGrid stroke="#E9EEEA" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} {...AXIS} />
                <YAxis type="category" dataKey="name" {...AXIS} width={112} />
                <Tooltip cursor={{ fill: '#F1F6F2' }} content={<ChartTooltip decimals={{ wqi: 0 }} />} />
                <Bar dataKey="wqi" name="WQI" radius={[0, 4, 4, 0]} maxBarSize={18}>
                  {byStation.map((s) => (
                    <Cell key={s.id} fill={wqiBand(s.wqi).color} />
                  ))}
                  <LabelList dataKey="wqi" position="right" formatter={(v) => Math.round(v)} style={{ fontSize: 11, fill: '#3C4A42' }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
          <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 px-2 text-[11.5px] text-ink-muted">
            {WQI_BANDS.map((b) => (
              <li key={b.label} className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm" style={{ background: b.color }} />
                {b.label} {b.min}+
              </li>
            ))}
          </ul>
        </ChartCard>
      </section>

      <ChartCard
        title="Water monitoring locations"
        subtitle="Latest sonde reading. Dots show whether each value is within its indicative range."
        bodyClassName="!px-0 !pb-0"
        footer={
          <div className="flex flex-wrap gap-4 text-[11.5px] text-ink-muted">
            <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-good" /> Normal</span>
            <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-moderate" /> Watch</span>
            <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-critical" /> Exceeds indicative range</span>
          </div>
        }
      >
        <DataTable columns={columns} rows={rows} initialSort={{ key: 'wqi', dir: 'asc' }} caption="Water quality readings by location" />
      </ChartCard>
    </div>
  );
}
