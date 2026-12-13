import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { attachHistory, mergeSummary } from '../data/environmentalData.js';
import { isoDate } from './format.js';

// Check data before it enters the cache. Render-time exceptions would bypass Retry.
function validRow(row) {
  if (!row || typeof row.sensorId !== 'string' || !Number.isSafeInteger(row.ts) ||
      !Number.isSafeInteger(row.count) || row.count < 1) return false;
  const keys = Object.keys(row.sum ?? {});
  return keys.length > 0 && keys.every(key =>
    Number.isFinite(row.sum[key]) && Number.isFinite(row.min?.[key]) &&
    Number.isFinite(row.max?.[key]) && row.min[key] <= row.max[key]);
}

async function fetchSummary(request, recent = false) {
  const data = await request('/readings/summary' + (recent ? '?recent=1' : ''));
  if (data?.simulated !== true || !Number.isSafeInteger(data.asOf) ||
      !Number.isSafeInteger(data.from) || data.from > data.asOf ||
      !Array.isArray(data.rows) || !data.rows.every(validRow)) {
    throw new Error('Invalid reading summary.');
  }
  return data;
}

export function useNetworkHistory(records, live, request, sampledAt) {
  const cache = useRef(null);
  const [summary, setSummary] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const retryHistory = useCallback(() => setAttempt(n => n + 1), []);

  useEffect(() => {
    if (!records) return;
    let active = true;
    const previous = cache.current;
    const now = Date.now();
    const recent = previous?.records === records && previous.request === request &&
      now - previous.data.asOf < 3600000 && isoDate(now) === isoDate(previous.data.asOf);
    async function load() {
      try {
        let update = await fetchSummary(request, recent);
        if (!active) return;
        // At a UTC date change the boundary between hours and days moves.
        if (recent && isoDate(update.asOf) !== isoDate(previous.data.asOf)) {
          update = await fetchSummary(request);
        } else if (recent) {
          update = mergeSummary(previous.data, update);
        }
        if (!active) return;
        cache.current = { records, request, data: update };
        setSummary(update);
        setFailed(false);
      } catch {
        if (!active) return;
        cache.current = null;
        setSummary(null);
        setFailed(true);
      }
    }
    load();
    return () => { active = false; };
  }, [request, records, sampledAt, attempt]);

  const stations = useMemo(() => attachHistory(live, summary), [live, summary]);
  const historyMessage = failed ? 'Could not load stored readings.' :
    !summary ? 'Loading stored readings...' : !summary.rows.length ? 'No stored readings yet.' : '';
  return { stations, historyMessage, retryHistory: failed ? retryHistory : null };
}
