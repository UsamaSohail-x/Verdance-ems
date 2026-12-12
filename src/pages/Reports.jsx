import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, LabelList } from 'recharts';
import { ArrowDownRight, ArrowUpRight, Download, FileSpreadsheet, Minus, Printer } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import ChartCard, { AXIS, ChartTooltip, GRID, Legend } from '../components/ChartCard';
import DateRangePicker from '../components/DateRangePicker';
import Modal from '../components/Modal';
import Segmented from '../components/Segmented';
import { DemoTag } from '../components/StatusBadge';
import { NoData } from '../components/Feedback';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { DATA_NOTICE, buildSeries, dailySeries, hourlySeries, previousRange, rangeLabel, resolveRange, stationsFor, summarize } from '../data/environmentalData';
import { PARAMETER_GROUPS } from '../data/monitoringStations';
import { METRICS, aqiBand, noiseBand, wqiBand } from '../utils/metrics';
import { fmtDate, fmtDateTime, fmtNum, isoDate, pctChange } from '../utils/format';
import { downloadFile, toCsv } from '../utils/csv';
import { useDocumentTitle } from '../utils/hooks';

const GROUP_METRICS = {
  air: ['aqi', 'pm25', 'pm10', 'no2', 'so2', 'o3', 'co2'],
  water: ['wqi', 'ph', 'do', 'turbidity', 'waterTemp', 'tds'],
  climate: ['temp', 'tempMax', 'tempMin', 'humidity'],
  noise: ['noise', 'noisePeak'],
};

// "Better" direction for each metric in the comparison table.
const BETTER = { aqi: 'down', pm25: 'down', pm10: 'down', no2: 'down', so2: 'down', o3: 'down', wqi: 'up', do: 'up', turbidity: 'down', tds: 'down', noise: 'down', noisePeak: 'down' };

function rowsFor(st, range) {
  const { start, end, hourly } = resolveRange(range);
  if (hourly) return hourlySeries(st).slice(24);
  return dailySeries(st).filter((r) => r.ts >= start.getTime() && r.ts <= end.getTime());
}

function ExportDialog({ open, onClose }) {
  const { stations, range, notify } = useApp();
  const [groups, setGroups] = useState(['air', 'water', 'climate', 'noise']);
  const [format, setFormat] = useState('csv');
  const [error, setError] = useState('');

  const run = () => {
    if (!groups.length) return setError('Choose at least one dataset.');
    const { hourly } = resolveRange(range);
    const metrics = [...new Set(groups.flatMap((g) => GROUP_METRICS[g]))];
    const rows = [];
    stations
      .filter((s) => s.groups.some((g) => groups.includes(g)))
      .forEach((s) =>
        rowsFor(s, range).forEach((r) => {
          const row = { timestamp: hourly ? new Date(r.ts).toISOString() : isoDate(r.ts), station_id: s.id, station_name: s.name, status: s.status };
          metrics.forEach((m) => {
            row[m] = r[m] ?? null;
          });
          rows.push(row);
        }),
      );
    const stamp = isoDate(new Date());
    const base = `verdance-simulated-${groups.join('-')}-${stamp}`;
    if (format === 'csv') {
      const cols = [
        { key: 'timestamp', label: 'timestamp' },
        { key: 'station_id', label: 'station_id' },
        { key: 'station_name', label: 'station_name' },
        { key: 'status', label: 'status' },
        ...metrics.map((m) => ({ key: m, label: `${m}${METRICS[m].unit ? ` (${METRICS[m].unit})` : ''}` })),
      ];
      downloadFile(`${base}.csv`, `# ${DATA_NOTICE}\n${toCsv(rows, cols)}`);
    } else {
      downloadFile(`${base}.json`, JSON.stringify({ notice: DATA_NOTICE, range: rangeLabel(range), generated: new Date().toISOString(), rows }, null, 2), 'application/json');
    }
    notify(`Exported ${rows.length.toLocaleString('en-GB')} rows as ${format.toUpperCase()}.`);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Export report data"
      description={`Exports readings for ${rangeLabel(range).toLowerCase()}. Files are labelled as simulated data.`}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-primary" onClick={run}><Download size={15} /> Download</button>
        </>
      }
    >
      <fieldset>
        <legend className="label">Datasets</legend>
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(PARAMETER_GROUPS).map(([k, g]) => (
            <label key={k} className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-[13px] ${groups.includes(k) ? 'border-forest bg-sage-mist' : 'border-line'}`}>
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#174D3A]"
                checked={groups.includes(k)}
                onChange={() => {
                  setError('');
                  setGroups((list) => (list.includes(k) ? list.filter((x) => x !== k) : [...list, k]));
                }}
              />
              {g.label}
            </label>
          ))}
        </div>
        {error && <p className="field-error">{error}</p>}
      </fieldset>
      <fieldset className="mt-4">
        <legend className="label">Format</legend>
        <Segmented value={format} onChange={setFormat} options={[{ value: 'csv', label: 'CSV (spreadsheet)' }, { value: 'json', label: 'JSON' }]} label="File format" />
      </fieldset>
    </Modal>
  );
}

function Change({ value, better }) {
  if (value == null) return <span className="text-ink-muted">–</span>;
  const flat = Math.abs(value) < 0.5;
  const good = !better || flat ? null : better === 'down' ? value < 0 : value > 0;
  const Icon = flat ? Minus : value > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 font-medium ${good == null ? 'text-ink-soft' : good ? 'text-good' : 'text-critical'}`}>
      <Icon size={14} />
      {fmtNum(Math.abs(value), 1)}%
    </span>
  );
}

export default function Reports() {
  useDocumentTitle('Reports & Analytics');
  const { stations, range, temp, settings } = useApp();
  const { user } = useAuth();
  const [exportOpen, setExportOpen] = useState(false);
  const [aqiView, setAqiView] = useState('station');
  const prev = previousRange(range);

  const summary = useMemo(() => {
    const air = stationsFor(stations, 'air');
    let good = 0;
    let total = 0;
    let exceed = 0;
    air.forEach((s) =>
      rowsFor(s, range).forEach((r) => {
        if (r.aqi == null) return;
        total += 1;
        if (r.aqi <= 50) good += 1;
        if (r.aqi > settings.aqiThreshold) exceed += 1;
      }),
    );
    let noiseExceed = 0;
    stationsFor(stations, 'noise').forEach((s) => rowsFor(s, range).forEach((r) => r.noise >= settings.noiseThreshold && (noiseExceed += 1)));
    return { goodPct: total ? (good / total) * 100 : null, exceed, noiseExceed, total };
  }, [stations, range, settings.aqiThreshold, settings.noiseThreshold]);

  const comparisonRows = useMemo(() => {
    const keys = ['aqi', 'pm25', 'no2', 'o3', 'wqi', 'do', 'turbidity', 'temp', 'humidity', 'noise'];
    return keys.map((k) => {
      const group = Object.entries(GROUP_METRICS).find(([, ms]) => ms.includes(k))[0];
      const list = stationsFor(stations, group);
      const cur = summarize(list, k, range);
      const before = summarize(list, k, prev);
      const isT = k === 'temp';
      return {
        k,
        name: METRICS[k].long,
        unit: isT ? temp.unit : METRICS[k].unit,
        cur: isT ? temp.convert(cur.avg) : cur.avg,
        prev: isT ? temp.convert(before.avg) : before.avg,
        min: isT ? temp.convert(cur.min) : cur.min,
        max: isT ? temp.convert(cur.max) : cur.max,
        change: pctChange(cur.avg, before.avg),
        decimals: METRICS[k].decimals,
      };
    });
  }, [stations, range, prev, temp]);

  const aqiByStation = useMemo(
    () =>
      stationsFor(stations, 'air')
        .map((s) => ({ id: s.id, name: s.name, cur: summarize([s], 'aqi', range).avg, prev: summarize([s], 'aqi', prev).avg }))
        .filter((r) => r.cur != null),
    [stations, range, prev],
  );
  const aqiTrend = useMemo(() => buildSeries(stationsFor(stations, 'air'), ['aqi'], range, resolveRange(range).hourly ? 1 : 7), [stations, range]);

  const waterRows = stationsFor(stations, 'water').map((s) => ({ ...s, wqi: summarize([s], 'wqi', range), ph: summarize([s], 'ph', range), do: summarize([s], 'do', range), turb: summarize([s], 'turbidity', range) }));
  const climateRows = stationsFor(stations, 'climate').map((s) => ({ ...s, t: summarize([s], 'temp', range), hi: summarize([s], 'tempMax', range), lo: summarize([s], 'tempMin', range), rh: summarize([s], 'humidity', range) }));
  const noiseRows = stationsFor(stations, 'noise').map((s) => ({ ...s, n: summarize([s], 'noise', range), p: summarize([s], 'noisePeak', range) }));

  const { start, end } = resolveRange(range);
  const sectionTable = 'overflow-x-auto';

  return (
    <div>
      <PageHeader
        title="Reports & analytics"
        description="Period summaries, comparisons with the previous period and per-station reports for each parameter group."
        actions={
          <>
            <DateRangePicker />
            <button type="button" className="btn-secondary" onClick={() => window.print()}>
              <Printer size={15} /> Print / PDF
            </button>
            <button type="button" className="btn-primary" onClick={() => setExportOpen(true)}>
              <FileSpreadsheet size={15} /> Export data
            </button>
          </>
        }
      />

      <section className="card relative mb-4 overflow-hidden">
        <img src="/images/reports.jpg" alt="Mountain peaks rising above a sea of low cloud" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
        <div className="absolute inset-0 bg-forest-deep/80" />
        <div className="relative grid gap-5 p-5 text-white sm:p-6 lg:grid-cols-[1.1fr_2fr]">
          <div>
            <DemoTag className="!bg-white/15 !text-white" />
            <h2 className="mt-2 text-[19px] font-semibold text-white">Environmental performance summary</h2>
            <p className="mt-1 text-[13px] text-white/75">
              {fmtDate(start)} to {fmtDate(end)} · {stations.length} stations · prepared for {user?.name}
            </p>
            <p className="mt-0.5 text-[12px] text-white/60">Generated {fmtDateTime(new Date())}</p>
          </div>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ['Days rated Good', summary.goodPct == null ? '–' : `${fmtNum(summary.goodPct, 0)}%`, 'of station-periods with AQI ≤ 50'],
              ['AQI exceedances', fmtNum(summary.exceed), `periods above AQI ${settings.aqiThreshold}`],
              ['Avg. water quality', fmtNum(comparisonRows.find((r) => r.k === 'wqi')?.cur), wqiBand(comparisonRows.find((r) => r.k === 'wqi')?.cur)?.label ?? ''],
              ['Noise exceedances', fmtNum(summary.noiseExceed), `periods at or above ${settings.noiseThreshold} dB(A)`],
            ].map(([label, value, hint]) => (
              <div key={label} className="rounded-lg bg-white/10 p-3 backdrop-blur-sm">
                <dt className="text-[12px] text-white/70">{label}</dt>
                <dd className="num mt-1 font-display text-[24px] font-semibold leading-none text-white">{value}</dd>
                <dd className="mt-1 text-[11px] text-white/60">{hint}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="space-y-4">
        <ChartCard title="Historical comparison" subtitle={`${rangeLabel(range)} against the previous period of equal length`} bodyClassName="!px-0 !pb-0">
          <div className={sectionTable}>
            <table className="table-base">
              <caption className="sr-only">Metric averages compared with the previous period</caption>
              <thead>
                <tr>
                  <th scope="col">Indicator</th>
                  <th scope="col" className="text-right">This period</th>
                  <th scope="col" className="text-right">Previous</th>
                  <th scope="col" className="text-right">Change</th>
                  <th scope="col" className="text-right">Min</th>
                  <th scope="col" className="text-right">Max</th>
                </tr>
              </thead>
              <tbody>
                {comparisonRows.map((r) => (
                  <tr key={r.k}>
                    <td className="font-medium text-ink">{r.name} {r.unit && <span className="font-normal text-ink-muted">({r.unit})</span>}</td>
                    <td className="num text-right font-semibold text-ink">{fmtNum(r.cur, r.decimals)}</td>
                    <td className="num text-right">{fmtNum(r.prev, r.decimals)}</td>
                    <td className="num text-right"><Change value={r.change} better={BETTER[r.k]} /></td>
                    <td className="num text-right">{fmtNum(r.min, r.decimals)}</td>
                    <td className="num text-right">{fmtNum(r.max, r.decimals)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>

        <ChartCard
          title="AQI trends"
          subtitle={aqiView === 'station' ? 'Average AQI per station, this period against the previous one' : `Network AQI in ${resolveRange(range).hourly ? 'hourly' : 'weekly'} buckets`}
          actions={<Segmented value={aqiView} onChange={setAqiView} size="sm" label="AQI view" options={[{ value: 'station', label: 'By station' }, { value: 'time', label: 'Over time' }]} />}
        >
          {aqiView === 'station' ? (
            aqiByStation.length ? (
              <>
                <Legend items={[{ label: 'This period', color: '#174D3A' }, { label: 'Previous period', color: '#A5C6AD' }]} />
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={aqiByStation} margin={{ top: 16, right: 8, left: -14, bottom: 0 }} barGap={3}>
                    <CartesianGrid {...GRID} />
                    <XAxis dataKey="name" {...AXIS} interval={0} tick={{ fontSize: 10.5, fill: '#78857D' }} tickFormatter={(v) => (v.length > 14 ? `${v.slice(0, 13)}…` : v)} />
                    <YAxis {...AXIS} />
                    <Tooltip cursor={{ fill: '#F1F6F2' }} content={<ChartTooltip decimals={{ cur: 0, prev: 0 }} />} />
                    <Bar dataKey="cur" name="This period" radius={[4, 4, 0, 0]} maxBarSize={30}>
                      {aqiByStation.map((r) => (
                        <Cell key={r.id} fill="#174D3A" />
                      ))}
                      <LabelList dataKey="cur" position="top" formatter={(v) => Math.round(v)} style={{ fontSize: 10.5, fill: '#3C4A42' }} />
                    </Bar>
                    <Bar dataKey="prev" name="Previous period" fill="#A5C6AD" radius={[4, 4, 0, 0]} maxBarSize={30} />
                  </BarChart>
                </ResponsiveContainer>
              </>
            ) : (
              <NoData />
            )
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <ComposedChart data={aqiTrend} margin={{ top: 10, right: 8, left: -14, bottom: 0 }}>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="label" {...AXIS} minTickGap={20} />
                <YAxis {...AXIS} />
                <Tooltip cursor={{ fill: '#F1F6F2' }} content={<ChartTooltip decimals={{ aqi: 0 }} />} />
                <Bar dataKey="aqi" name="AQI" fill="#A5C6AD" radius={[4, 4, 0, 0]} maxBarSize={36} />
                <Line type="monotone" dataKey="aqi" name="Trend" stroke="#174D3A" strokeWidth={2} dot={false} legendType="none" />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          <ChartCard title="Water quality report" subtitle="Period averages by location" bodyClassName="!px-0 !pb-0">
            <div className={sectionTable}>
              <table className="table-base">
                <thead>
                  <tr><th>Location</th><th className="text-right">WQI</th><th className="text-right">pH</th><th className="text-right">DO</th><th className="text-right">NTU</th></tr>
                </thead>
                <tbody>
                  {waterRows.map((r) => (
                    <tr key={r.id}>
                      <td className="max-w-[150px] truncate font-medium text-ink" title={r.name}>{r.name}</td>
                      <td className="num text-right font-semibold" style={{ color: wqiBand(r.wqi.avg)?.color }}>{fmtNum(r.wqi.avg)}</td>
                      <td className="num text-right">{fmtNum(r.ph.avg, 2)}</td>
                      <td className="num text-right">{fmtNum(r.do.avg, 1)}</td>
                      <td className="num text-right">{fmtNum(r.turb.avg, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ChartCard>
          <ChartCard title="Temperature report" subtitle={`Mean, highest and lowest (${temp.unit}), humidity (%)`} bodyClassName="!px-0 !pb-0">
            <div className={sectionTable}>
              <table className="table-base">
                <thead>
                  <tr><th>Station</th><th className="text-right">Mean</th><th className="text-right">High</th><th className="text-right">Low</th><th className="text-right">RH</th></tr>
                </thead>
                <tbody>
                  {climateRows.map((r) => (
                    <tr key={r.id}>
                      <td className="max-w-[150px] truncate font-medium text-ink" title={r.name}>{r.name}</td>
                      <td className="num text-right font-semibold text-ink">{temp.format(r.t.avg)}</td>
                      <td className="num text-right">{temp.format(resolveRange(range).hourly ? r.t.max : r.hi.max)}</td>
                      <td className="num text-right">{temp.format(resolveRange(range).hourly ? r.t.min : r.lo.min)}</td>
                      <td className="num text-right">{fmtNum(r.rh.avg)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ChartCard>
          <ChartCard title="Noise pollution report" subtitle="LAeq average and highest LAmax, dB(A)" bodyClassName="!px-0 !pb-0">
            <div className={sectionTable}>
              <table className="table-base">
                <thead>
                  <tr><th>Station</th><th className="text-right">LAeq</th><th className="text-right">LAmax</th><th>Class</th></tr>
                </thead>
                <tbody>
                  {noiseRows.map((r) => (
                    <tr key={r.id}>
                      <td className="max-w-[150px] truncate font-medium text-ink" title={r.name}>{r.name}</td>
                      <td className="num text-right font-semibold text-ink">{fmtNum(r.n.avg, 1)}</td>
                      <td className="num text-right">{fmtNum(r.p.max, 1)}</td>
                      <td>{r.n.avg != null ? <span style={{ color: noiseBand(r.n.avg).color }} className="font-medium">{noiseBand(r.n.avg).label}</span> : '–'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ChartCard>
        </div>

        <ChartCard title="Downloads" subtitle="Export the readings behind this report" className="no-print">
          <div className="grid gap-3 px-2 pb-1 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(PARAMETER_GROUPS).map(([k, g]) => (
              <QuickExport key={k} group={k} label={g.label} />
            ))}
          </div>
        </ChartCard>
      </div>

      {exportOpen && <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} />}
    </div>
  );
}

function QuickExport({ group, label }) {
  const { stations, range, notify } = useApp();
  const list = stationsFor(stations, group);
  const run = () => {
    const metrics = GROUP_METRICS[group];
    const { hourly } = resolveRange(range);
    const rows = list.flatMap((s) => rowsFor(s, range).map((r) => ({ ...r, station_id: s.id, station_name: s.name, timestamp: hourly ? new Date(r.ts).toISOString() : isoDate(r.ts) })));
    const cols = [
      { key: 'timestamp', label: 'timestamp' },
      { key: 'station_id', label: 'station_id' },
      { key: 'station_name', label: 'station_name' },
      ...metrics.map((m) => ({ key: m, label: `${m}${METRICS[m].unit ? ` (${METRICS[m].unit})` : ''}` })),
    ];
    downloadFile(`verdance-simulated-${group}-${isoDate(new Date())}.csv`, `# ${DATA_NOTICE}\n${toCsv(rows, cols)}`);
    notify(`${label} CSV downloaded (${rows.length} rows).`);
  };
  return (
    <button type="button" onClick={run} className="flex items-center gap-3 rounded-lg border border-line px-3 py-3 text-left transition-colors hover:border-forest/40 hover:bg-sage-mist">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sage-light text-forest">
        <Download size={16} />
      </span>
      <span>
        <span className="block text-[13px] font-semibold text-ink">{label}</span>
        <span className="block text-[11.5px] text-ink-muted">{list.length} stations · CSV</span>
      </span>
    </button>
  );
}
