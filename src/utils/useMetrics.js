import { useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { autoBucket, buildSeries, previousRange, reportingStations, stationsFor, summarize } from '../data/environmentalData';
import { pctChange } from './format';

// Average of a metric over the active range for one parameter group, with
// the previous equal-length period for comparison and a sparkline series.
export function useNetworkMetric(metric, group, stationFilter = null) {
  const { stations, range } = useApp();
  return useMemo(() => {
    let list = stationsFor(stations, group);
    if (stationFilter && stationFilter !== 'all') list = list.filter((s) => s.id === stationFilter);
    const live = reportingStations(list, metric);
    const cur = summarize(list, metric, range);
    const prev = summarize(list, metric, previousRange(range));
    const series = buildSeries(list, [metric], range, autoBucket(range));
    return {
      ...cur,
      prev: prev.avg,
      change: pctChange(cur.avg, prev.avg),
      absChange: cur.avg != null && prev.avg != null ? cur.avg - prev.avg : null,
      spark: series.map((r) => ({ v: r[metric] })),
      series,
      stationCount: list.length,
      reporting: live.length,
    };
  }, [stations, range, metric, group, stationFilter]);
}

export function comparisonLabel(range) {
  if (range.preset === '24h') return 'vs previous 24 h';
  if (range.preset === 'custom') return 'vs previous period';
  return `vs previous ${range.preset.replace('d', ' days')}`;
}
