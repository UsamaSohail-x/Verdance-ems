import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Area, Bar, BarChart, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, AreaChart, ReferenceLine } from 'recharts';
import { ArrowDownToLine, ArrowUpToLine, Droplets, Thermometer, ThermometerSun, CloudFog } from 'lucide-react';
import PageHeader, { BannerControls } from '../components/PageHeader';
import ChartCard, { AXIS, ChartTooltip, GRID, Legend } from '../components/ChartCard';
import StationFilter from '../components/StationFilter';
import DateRangePicker from '../components/DateRangePicker';
import Segmented from '../components/Segmented';
import DataTable from '../components/DataTable';
import StatusBadge from '../components/StatusBadge';
import { StatTile } from '../components/MetricCard';
import { NoData } from '../components/Feedback';
import { useApp } from '../context/AppContext';
import { autoBucket, buildSeries, dailySeries, lastUpdate, latestReading, rangeLabel, reportingStations, stationsFor, summarize, previousRange } from '../data/environmentalData';
import { STATUS_META } from '../data/monitoringStations';
import { humidityBand, tempBand } from '../utils/metrics';
import { TODAY, addDays, fmtDay, fmtNum, fmtWeekday, timeAgo } from '../utils/format';
import { useDocumentTitle } from '../utils/hooks';

function mean(list) {
  const v = list.filter((x) => x != null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

function dayAverages(scope, from, to) {
  const out = [];
  for (let d = new Date(from); d <= to; d = addDays(d, 1)) {
    const ts = d.getTime();
    const rows = scope.map((s) => dailySeries(s).find((r) => r.ts === ts)).filter(Boolean);
    out.push({ ts, temp: mean(rows.map((r) => r.temp)), humidity: mean(rows.map((r) => r.humidity)) });
  }
  return out;
}

export default function TemperatureHumidity() {
  useDocumentTitle('Temperature & Humidity');
  const { stations, range, temp } = useApp();
  const [stationId, setStationId] = useState('all');
  const [compare, setCompare] = useState('daily');
  const climate = stationsFor(stations, 'climate');
  const scope = stationId === 'all' ? climate : climate.filter((s) => s.id === stationId);
  const scopeName = stationId === 'all' ? 'Network average' : scope[0]?.name;

  const latest = reportingStations(scope).map(latestReading).filter(Boolean);
  const nowTemp = mean(latest.map((r) => r.temp));
  const nowRh = mean(latest.map((r) => r.humidity));
  const tAvg = summarize(scope, 'temp', range);
  const tMax = summarize(scope, 'tempMax', range);
  const tMin = summarize(scope, 'tempMin', range);
  const rh = summarize(scope, 'humidity', range);
  const tPrev = summarize(scope, 'temp', previousRange(range));
  const hourly = range.preset === '24h';

  const history = useMemo(() => {
    const rows = buildSeries(scope, ['temp', 'tempMax', 'tempMin', 'humidity'], range, autoBucket(range));
    return rows.map((r) => ({
      ...r,
      temp: temp.convert(r.temp),
      band: r.tempMin == null || hourly ? null : [temp.convert(r.tempMin), temp.convert(r.tempMax)],
    }));
  }, [scope, range, temp, hourly]);

  const comparison = useMemo(() => {
    if (compare === 'daily') {
      const cur = dayAverages(scope, addDays(TODAY, -6), TODAY);
      const prev = dayAverages(scope, addDays(TODAY, -13), addDays(TODAY, -7));
      return cur.map((c, i) => ({ label: `${fmtWeekday(c.ts)} ${fmtDay(c.ts).split(' ')[0]}`, current: temp.convert(c.temp), previous: temp.convert(prev[i]?.temp) }));
    }
    const weeks = [];
    for (let w = 7; w >= 0; w--) {
      const end = addDays(TODAY, -w * 7);
      const start = addDays(end, -6);
      const days = dayAverages(scope, start, end);
      weeks.push({ label: `w/c ${fmtDay(start)}`, current: temp.convert(mean(days.map((d) => d.temp))), humidity: mean(days.map((d) => d.humidity)) });
    }
    return weeks;
  }, [scope, compare, temp]);

  const rows = climate.map((s) => {
    const r = latestReading(s) ?? {};
    return { ...s, r, updated: lastUpdate(s), avg: summarize([s], 'temp', range).avg, rhAvg: summarize([s], 'humidity', range).avg };
  });
  const columns = [
    { key: 'name', label: 'Station', render: (s) => <Link to={`/locations/${s.id}`} className="hover:text-forest"><span className="block font-medium text-ink">{s.name}</span><span className="block text-[11.5px] text-ink-muted">{s.setting}</span></Link> },
    { key: 'status', label: 'Status', sortValue: (s) => s.status, render: (s) => <StatusBadge tone={STATUS_META[s.status].tone}>{STATUS_META[s.status].label}</StatusBadge> },
    { key: 'temp', label: `Now (${temp.unit})`, align: 'right', sortValue: (s) => s.r.temp, render: (s) => (s.status === 'offline' ? '–' : temp.format(s.r.temp)) },
    { key: 'avg', label: `Period avg. (${temp.unit})`, align: 'right', render: (s) => temp.format(s.avg) },
    { key: 'humidity', label: 'RH now (%)', align: 'right', sortValue: (s) => s.r.humidity, render: (s) => (s.status === 'offline' ? '–' : fmtNum(s.r.humidity)) },
    { key: 'rhAvg', label: 'RH avg. (%)', align: 'right', render: (s) => fmtNum(s.rhAvg) },
    { key: 'band', label: 'Conditions', sortable: false, render: (s) => (s.r.temp != null ? <StatusBadge tone={tempBand(s.r.temp).tone}>{tempBand(s.r.temp).label}, {humidityBand(s.r.humidity)?.label.toLowerCase()}</StatusBadge> : '–') },
    { key: 'updated', label: 'Updated', align: 'right', sortValue: (s) => s.updated, render: (s) => (s.updated ? timeAgo(s.updated) : 'Never') },
  ];

  const diff = tAvg.avg != null && tPrev.avg != null ? temp.delta(tAvg.avg - tPrev.avg) : null;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Climate"
        title="Temperature & humidity"
        description="Air temperature and relative humidity from park, urban and upland stations, with daily ranges and week-on-week comparisons."
        image="/images/climate.jpg"
        imageAlt="Dark storm clouds building over the horizon"
        actions={
          <BannerControls>
            <StationFilter stations={climate} value={stationId} onChange={setStationId} />
            <DateRangePicker />
          </BannerControls>
        }
      />

      <section className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <StatTile icon={Thermometer} label="Current temperature" value={temp.convert(nowTemp)} unit={temp.unit} decimals={1} hint={tempBand(nowTemp)?.label} tone={tempBand(nowTemp)?.tone} />
        <StatTile icon={ThermometerSun} label="Average temperature" value={temp.convert(tAvg.avg)} unit={temp.unit} decimals={1} hint={diff == null ? rangeLabel(range) : `${diff > 0 ? '+' : ''}${fmtNum(diff, 1)} ${temp.unit} vs previous period`} />
        <StatTile icon={ArrowUpToLine} label="Maximum" value={temp.convert(hourly ? tAvg.max : tMax.max)} unit={temp.unit} decimals={1} hint={`Highest in ${rangeLabel(range).toLowerCase()}`} />
        <StatTile icon={ArrowDownToLine} label="Minimum" value={temp.convert(hourly ? tAvg.min : tMin.min)} unit={temp.unit} decimals={1} hint={`Lowest in ${rangeLabel(range).toLowerCase()}`} />
        <StatTile icon={Droplets} label="Relative humidity" value={nowRh} unit="%" hint={humidityBand(nowRh)?.label} tone={humidityBand(nowRh)?.tone} />
        <StatTile icon={CloudFog} label="Average humidity" value={rh.avg} unit="%" hint={`Range ${fmtNum(rh.min)}–${fmtNum(rh.max)}%`} />
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <ChartCard className="lg:col-span-2" title="Historical temperature" subtitle={`${scopeName} · ${rangeLabel(range)}${hourly ? ' · hourly' : ' · daily mean with min–max range'}`}>
          {history.length === 0 ? (
            <NoData />
          ) : (
            <>
              <Legend items={[{ label: `Mean (${temp.unit})`, color: '#E58B35', line: true }, ...(hourly ? [] : [{ label: 'Daily min–max', color: '#F6D7B8' }])]} />
              <ResponsiveContainer width="100%" height={300}>
                <ComposedChart data={history} margin={{ top: 10, right: 8, left: -14, bottom: 0 }}>
                  <CartesianGrid {...GRID} />
                  <XAxis dataKey="label" {...AXIS} minTickGap={24} />
                  <YAxis {...AXIS} allowDecimals={false} domain={[(min) => Math.floor((min - 1) / 2) * 2, (max) => Math.ceil((max + 1) / 2) * 2]} />
                  <Tooltip
                    content={({ active, payload, label }) =>
                      active && payload?.length ? (
                        <div className="rounded-lg border border-line bg-white px-3 py-2 text-[12.5px] shadow-pop">
                          <p className="mb-1 text-[11.5px] font-semibold text-ink-muted">{label}</p>
                          <p>Mean <b className="num">{fmtNum(payload[0].payload.temp, 1)} {temp.unit}</b></p>
                          {payload[0].payload.band && (
                            <p className="text-ink-soft">
                              Range {fmtNum(payload[0].payload.band[0], 1)} to {fmtNum(payload[0].payload.band[1], 1)} {temp.unit}
                            </p>
                          )}
                        </div>
                      ) : null
                    }
                  />
                  {!hourly && <Area type="monotone" dataKey="band" stroke="none" fill="#F6D7B8" fillOpacity={0.7} connectNulls />}
                  <Line type="monotone" dataKey="temp" name="Mean" stroke="#E58B35" strokeWidth={2.2} dot={false} activeDot={{ r: 4 }} connectNulls />
                </ComposedChart>
              </ResponsiveContainer>
            </>
          )}
        </ChartCard>

        <ChartCard title="Humidity trend" subtitle={`Relative humidity (%) · ${rangeLabel(range)}`}>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={history} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="rhFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4C8BCB" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#4C8BCB" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="label" {...AXIS} minTickGap={30} />
              <YAxis {...AXIS} domain={[40, 100]} />
              <ReferenceLine y={70} stroke="#A5C6AD" strokeDasharray="4 4" />
              <Tooltip content={<ChartTooltip units={{ humidity: '%' }} decimals={{ humidity: 0 }} />} />
              <Area type="monotone" dataKey="humidity" name="Humidity" stroke="#4C8BCB" strokeWidth={2} fill="url(#rhFill)" connectNulls />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
      </section>

      <ChartCard
        title={compare === 'daily' ? 'Daily comparison' : 'Weekly comparison'}
        subtitle={compare === 'daily' ? 'Mean temperature for the last 7 days against the 7 days before' : 'Mean temperature for each of the last 8 weeks'}
        actions={<Segmented value={compare} onChange={setCompare} options={[{ value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }]} size="sm" label="Comparison period" />}
      >
        <Legend items={compare === 'daily' ? [{ label: 'This week', color: '#174D3A' }, { label: 'Previous week', color: '#A5C6AD' }] : [{ label: `Weekly mean (${temp.unit})`, color: '#2F7D59' }]} />
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={comparison} margin={{ top: 10, right: 8, left: -14, bottom: 0 }} barGap={3}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="label" {...AXIS} interval={0} tick={{ fontSize: 10.5, fill: '#78857D' }} />
            <YAxis {...AXIS} />
            <Tooltip cursor={{ fill: '#F1F6F2' }} content={<ChartTooltip units={{ current: temp.unit, previous: temp.unit }} />} />
            <Bar dataKey="current" name={compare === 'daily' ? 'This week' : 'Weekly mean'} fill={compare === 'daily' ? '#174D3A' : '#2F7D59'} radius={[4, 4, 0, 0]} maxBarSize={28} />
            {compare === 'daily' && <Bar dataKey="previous" name="Previous week" fill="#A5C6AD" radius={[4, 4, 0, 0]} maxBarSize={28} />}
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Readings by station" subtitle="Current conditions and averages for the selected period" bodyClassName="!px-0 !pb-0">
        <DataTable columns={columns} rows={rows} initialSort={{ key: 'temp', dir: 'desc' }} caption="Temperature and humidity by station" />
      </ChartCard>
    </div>
  );
}
