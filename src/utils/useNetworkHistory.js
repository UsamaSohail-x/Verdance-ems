import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { attachHistory, mergeSummary } from '../data/environmentalData.js';
import { isoDate } from './format.js';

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
        let update = await request('/readings/summary' + (recent ? '?recent=1' : ''));
        if (!active) return;
        // At a UTC date change the boundary between hours and days moves.
        if (recent && isoDate(update.asOf) !== isoDate(previous.data.asOf)) {
          update = await request('/readings/summary');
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
