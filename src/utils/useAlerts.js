import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { load, save } from './storage';
import { METRICS } from './metrics';

const reasons = {
  recovered: 'The reading returned within the rule threshold.',
  'rule-changed': 'The rule was edited.',
  'rule-inactive': 'The rule was paused or removed.',
};

function displayAlert(row, read) {
  const { label, unit } = METRICS[row.metric];
  const direction = row.operator === 'gt' ? 'above' : 'below';
  const suffix = unit ? ' ' + unit : '';
  return {
    ...row,
    time: Date.parse(row.openedAt),
    title: label + ' ' + direction + ' ' + row.threshold + suffix,
    description: 'Simulated reading at opening. ' + (reasons[row.reason] || 'Demonstration threshold only.'),
    metric: label + ' ' + row.value + suffix,
    state: !row.open ? 'Closed' : row.acknowledgedAt ? 'Acknowledged' : 'Open',
    read,
  };
}

export function useAlerts(request, userId, notify) {
  const key = 'verdance.' + userId + '.alertsRead';
  const [readIds, setReadIds] = useState(() => load(key, {}) ?? {});
  const [rows, setRows] = useState([]);
  const [alertError, setError] = useState('');
  const [loadingAlerts, setLoading] = useState(true);
  const sequence = useRef(0);
  const known = useRef(null);

  const refreshAlerts = useCallback(async () => {
    const current = ++sequence.current;
    try {
      const list = await request('/alerts');
      if (current !== sequence.current) return;
      if (known.current) {
        const fresh = list.filter(row => row.open && !known.current.has(row.id));
        if (fresh.length) {
          const first = fresh[0];
          const message = fresh.length === 1
            ? first.stationId + ' · ' + displayAlert(first, false).title
            : fresh.length + ' new simulated alerts';
          notify(message, fresh.some(row => row.severity === 'critical') ? 'critical' : first.severity);
        }
      }
      known.current = new Set(list.map(row => row.id));
      setRows(list);
      setError('');
    } catch (error) {
      if (current === sequence.current) setError(error.message);
    } finally {
      if (current === sequence.current) setLoading(false);
    }
  }, [request, notify]);

  useEffect(() => {
    void refreshAlerts();
    // Invalidate any pending request when the provider unmounts.
    return () => { sequence.current = sequence.current + 1; };
  }, [refreshAlerts]);

  const alerts = useMemo(() => rows.map(row => displayAlert(row, Boolean(readIds[row.id]))), [rows, readIds]);
  useEffect(() => {
    if (!loadingAlerts && !alertError) {
      save(key, Object.fromEntries(alerts.filter(row => row.read).map(row => [row.id, true])));
    }
  }, [alerts, key, loadingAlerts, alertError]);

  const setAlertRead = useCallback((id, read) => {
    setReadIds(previous => ({ ...previous, [id]: read }));
  }, []);
  const markAllRead = useCallback(ids => {
    const selected = ids ?? rows.map(row => row.id);
    setReadIds(previous => ({ ...previous, ...Object.fromEntries(selected.map(id => [id, true])) }));
  }, [rows]);
  const acknowledgeAlert = useCallback(async id => {
    try {
      const saved = await request('/alerts/' + id + '/acknowledge', { method: 'PATCH' });
      setRows(list => list.map(row => row.id === id && row.open ? saved : row));
      setAlertRead(id, true);
      notify('Alert acknowledged.');
    } catch (error) {
      notify(error.message, 'critical');
      await refreshAlerts();
    }
  }, [request, notify, refreshAlerts, setAlertRead]);

  return { alerts, alertError, loadingAlerts, refreshAlerts, acknowledgeAlert, markAllRead, setAlertRead };
}
