import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Area, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, LabelList } from 'recharts';
import { Activity, AudioLines, Megaphone, Volume1, Volume2 } from 'lucide-react';
import PageHeader, { BannerControls } from '../components/PageHeader';
import ChartCard, { AXIS, ChartTooltip, GRID, Legend } from '../components/ChartCard';
import StationFilter from '../components/StationFilter';
import DateRangePicker from '../components/DateRangePicker';
import DataTable from '../components/DataTable';
import StatusBadge from '../components/StatusBadge';
import AlertItem from '../components/AlertItem';
import { StatTile } from '../components/MetricCard';
import { EmptyState, NoData } from '../components/Feedback';
import { useApp } from '../context/AppContext';
import { autoBucket, buildSeries, hourlySeries, lastUpdate, latestReading, rangeLabel, reportingStations, stationsFor, summarize } from '../data/environmentalData';
import { STATUS_META } from '../data/monitoringStations';
import { NOISE_BANDS, noiseBand } from '../utils/metrics';
import { fmtNum, timeAgo } from '../utils/format';
import { useDocumentTitle } from '../utils/hooks';

export default function NoiseMonitoring() {
  useDocumentTitle('Noise Monitoring');
  const { stations, range, alerts, settings } = useApp();
  const [stationId, setStationId] = useState('all');
  const noiseStations = stationsFor(stations, 'noise');
  const scope = stationId === 'all' ? noiseStations : noiseStations.filter((s) => s.id === stationId);
  const scopeName = stationId === 'all' ? 'Network average' : scope[0]?.name;
  const threshold = settings.noiseThreshold;

  const latest = reportingStations(scope).map(latestReading).filter(Boolean);
  const now = latest.length ? latest.reduce((a, r) => a + r.noise, 0) / latest.length : null;
  const avg = summarize(scope, 'noise', range);
  const peak = summarize(scope, 'noisePeak', range);
  const band = noiseBand(now);

  const history = useMemo(() => buildSeries(scope, ['noise', 'noisePeak'], range, autoBucket(range)), [scope, range]);

  // Typical day profile from the last 24 hourly samples.
  const profile = useMemo(() => {
    const hours = Array.from({ length: 24 }, (_, h) => ({ hour: `${String(h).padStart(2, '0')}:00`, vals: [] }));
    reportingStations(scope).forEach((s) =>
      hourlySeries(s)
        .slice(24)
        .forEach((r) => {
          if (r.noise != null) hours[new Date(r.ts).getHours()].vals.push(r.noise);
        }),
    );
    return hours.map((h) => ({ hour: h.hour, noise: h.vals.length ? h.vals.reduce((a, b) => a + b, 0) / h.vals.length : null }));
  }, [scope]);

  const byStation = useMemo(
    () =>
      noiseStations
        .map((s) => ({ id: s.id, name: s.name, noise: summarize([s], 'noise', range).avg, peak: summarize([s], 'noisePeak', range).max }))
        .filter((r) => r.noise != null)
        .sort((a, b) => b.noise - a.noise),
    [noiseStations, range],
  );

  const noiseAlerts = alerts.filter((a) => a.category === 'noise').sort((a, b) => b.time - a.time);
  const exceedHours = profile.filter((p) => p.noise != null && p.noise >= threshold).length;

  const rows = noiseStations.map((s) => ({ ...s, r: latestReading(s) ?? {}, updated: lastUpdate(s), avg: summarize([s], 'noise', range).avg, peak: summarize([s], 'noisePeak', range).max }));
  const columns = [
    { key: 'name', label: 'Station', render: (s) => <Link to={`/locations/${s.id}`} className="hover:text-forest"><span className="block font-medium text-ink">{s.name}</span><span className="block text-[11.5px] text-ink-muted">{s.setting}</span></Link> },
    { key: 'status', label: 'Status', sortValue: (s) => s.status, render: (s) => <StatusBadge tone={STATUS_META[s.status].tone}>{STATUS_META[s.status].label}</StatusBadge> },
    { key: 'now', label: 'LAeq now', align: 'right', sortValue: (s) => s.r.noise, render: (s) => (s.status === 'offline' || s.r.noise == null ? '–' : `${fmtNum(s.r.noise, 1)} dB(A)`) },
    { key: 'avg', label: 'Period avg.', align: 'right', render: (s) => (s.avg == null ? '–' : `${fmtNum(s.avg, 1)} dB(A)`) },
    { key: 'peak', label: 'Peak LAmax', align: 'right', render: (s) => (s.peak == null ? '–' : `${fmtNum(s.peak, 1)} dB(A)`) },
    { key: 'class', label: 'Classification', sortable: false, render: (s) => (s.avg != null ? <StatusBadge tone={noiseBand(s.avg).tone}>{noiseBand(s.avg).label}</StatusBadge> : '–') },
    { key: 'updated', label: 'Updated', align: 'right', sortValue: (s) => s.updated, render: (s) => (s.updated ? timeAgo(s.updated) : 'Never') },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Noise"
        title="Noise monitoring"
        description="A-weighted sound levels from roadside, city-centre and flight-path monitors. LAeq is the energy average; LAmax is the loudest single event."
        image="/images/noise.jpg"
        imageAlt="Aerial view of a dense city with high-rise towers"
        actions={
          <BannerControls>
            <StationFilter stations={noiseStations} value={stationId} onChange={setStationId} />
            <DateRangePicker />
          </BannerControls>
        }
      />

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile icon={Volume2} label="Current noise level" value={now} unit="dB(A)" decimals={1} hint={band ? `${band.label}. ${band.note}` : 'No current reading'} tone={band?.tone} />
        <StatTile icon={Volume1} label="Average noise level" value={avg.avg} unit="dB(A)" decimals={1} hint={`LAeq over ${rangeLabel(range).toLowerCase()}`} />
        <StatTile icon={Megaphone} label="Peak noise level" value={peak.max} unit="dB(A)" decimals={1} hint="Highest LAmax recorded" tone={peak.max >= 85 ? 'critical' : undefined} />
        <StatTile icon={Activity} label={`Hours above ${threshold} dB(A)`} value={exceedHours} unit="of 24" hint="Network profile, last 24 hours" tone={exceedHours > 4 ? 'warning' : 'good'} />
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <ChartCard className="lg:col-span-2" title="Historical noise levels" subtitle={`${scopeName} · ${rangeLabel(range)}`}>
          {history.length === 0 ? (
            <NoData />
          ) : (
            <>
              <Legend items={[{ label: 'LAeq', color: '#174D3A', line: true }, { label: 'LAmax', color: '#A5C6AD' }, { label: `Alert threshold (${threshold} dB(A))`, color: '#D9534F', line: true }]} />
              <ResponsiveContainer width="100%" height={300}>
                <ComposedChart data={history} margin={{ top: 10, right: 8, left: -14, bottom: 0 }}>
                  <CartesianGrid {...GRID} />
                  <XAxis dataKey="label" {...AXIS} minTickGap={24} />
                  <YAxis {...AXIS} domain={[40, 100]} />
                  <Tooltip content={<ChartTooltip units={{ noise: 'dB(A)', noisePeak: 'dB(A)' }} />} />
                  <ReferenceLine y={threshold} stroke="#D9534F" strokeDasharray="4 4" />
                  <Area type="monotone" dataKey="noisePeak" name="LAmax" stroke="#A5C6AD" fill="#A5C6AD" fillOpacity={0.22} strokeWidth={1.4} connectNulls />
                  <Line type="monotone" dataKey="noise" name="LAeq" stroke="#174D3A" strokeWidth={2.2} dot={false} activeDot={{ r: 4 }} connectNulls />
                </ComposedChart>
              </ResponsiveContainer>
            </>
          )}
        </ChartCard>

        <ChartCard title="Noise classification" subtitle="Bands used for status labels">
          <ul className="space-y-2.5 px-2">
            {NOISE_BANDS.map((b, i) => {
              const lo = i === 0 ? 0 : NOISE_BANDS[i - 1].max;
              const active = band?.label === b.label;
              return (
                <li key={b.label} className={`rounded-lg border px-3 py-2.5 ${active ? 'border-forest/40 bg-sage-mist' : 'border-line'}`}>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-[13px] font-semibold">
                      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: b.color }} />
                      {b.label}
                    </span>
                    <span className="num text-[12px] text-ink-muted">{i === NOISE_BANDS.length - 1 ? `${lo}+ dB(A)` : `${lo === 0 ? '<' : `${lo}–`}${b.max} dB(A)`}</span>
                  </div>
                  <p className="mt-0.5 text-[12px] text-ink-muted">{b.note}</p>
                </li>
              );
            })}
          </ul>
        </ChartCard>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Location comparison" subtitle={`Average LAeq per station · ${rangeLabel(range)}`}>
          {byStation.length === 0 ? (
            <NoData />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={byStation} layout="vertical" margin={{ top: 4, right: 44, left: 4, bottom: 0 }}>
                <CartesianGrid stroke="#E9EEEA" horizontal={false} />
                <XAxis type="number" domain={[40, 80]} {...AXIS} />
                <YAxis type="category" dataKey="name" {...AXIS} width={140} />
                <Tooltip cursor={{ fill: '#F1F6F2' }} content={<ChartTooltip units={{ noise: 'dB(A)' }} />} />
                <ReferenceLine x={threshold} stroke="#D9534F" strokeDasharray="4 4" />
                <Bar dataKey="noise" name="Average LAeq" radius={[0, 4, 4, 0]} maxBarSize={18}>
                  {byStation.map((s) => (
                    <Cell key={s.id} fill={noiseBand(s.noise).color} />
                  ))}
                  <LabelList dataKey="noise" position="right" formatter={(v) => fmtNum(v, 1)} style={{ fontSize: 11, fill: '#3C4A42' }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
        <ChartCard title="24-hour profile" subtitle={`${scopeName} · hourly LAeq, last 24 hours`}>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={profile} margin={{ top: 10, right: 8, left: -14, bottom: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="hour" {...AXIS} interval={2} />
              <YAxis {...AXIS} domain={[30, 80]} />
              <Tooltip cursor={{ fill: '#F1F6F2' }} content={<ChartTooltip units={{ noise: 'dB(A)' }} />} />
              <ReferenceLine y={threshold} stroke="#D9534F" strokeDasharray="4 4" />
              <Bar dataKey="noise" name="LAeq" radius={[3, 3, 0, 0]} maxBarSize={16}>
                {profile.map((p) => (
                  <Cell key={p.hour} fill={p.noise >= threshold ? '#E58B35' : '#2F7D59'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <ChartCard className="lg:col-span-2" title="Noise stations" subtitle="Latest and period values" bodyClassName="!px-0 !pb-0">
          <DataTable columns={columns} rows={rows} initialSort={{ key: 'avg', dir: 'desc' }} caption="Noise monitoring stations" />
        </ChartCard>
        <ChartCard title="High-noise alerts" subtitle={`${noiseAlerts.length} in the alert log`} actions={<Link to="/alerts?category=noise" className="btn-ghost btn-sm">Open log</Link>} bodyClassName="!px-0 !pb-0">
          {noiseAlerts.length ? (
            <ul className="divide-y divide-line">
              {noiseAlerts.map((a) => (
                <AlertItem key={a.id} alert={a} compact />
              ))}
            </ul>
          ) : (
            <EmptyState icon={AudioLines} title="No noise alerts" description="Nothing has crossed the configured thresholds." />
          )}
        </ChartCard>
      </section>
    </div>
  );
}
