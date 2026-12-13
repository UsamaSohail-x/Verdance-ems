import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { METRICS } from '../utils/metrics';
import { PARAMETER_GROUPS } from '../data/monitoringStations';
import StatusBadge from './StatusBadge';

const endpoint = '/alert-rules';
const conditions = { gt: 'Above', lt: 'Below' };
const levels = { info: 'Information', warning: 'Warning', critical: 'Critical' };

export default function AlertRules() {
  const { user, request } = useAuth();
  const { stations, refreshStations } = useApp();
  const admin = user.role === 'Environmental Administrator';
  const [data, setData] = useState(null);
  const [draft, setDraft] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    request(endpoint).then(result => {
      if (active) setData(result);
    }).catch(err => {
      if (active) setError(err.message);
    });
    return () => { active = false; };
  }, [request]);

  const sensors = stations.flatMap(st => st.sensors.map(sensor => ({
    ...sensor, title: st.name + ' · ' + sensor.label + ' (' + PARAMETER_GROUPS[sensor.group].short + ')' +
      (sensor.enabled ? '' : ' · Paused'),
  })));
  const sensor = sensors.find(item => item.id === draft?.sensorId);
  const options = data?.metrics[sensor?.group] || {};
  const [min, max] = options[draft?.metric] || [];

  function edit(fields) {
    setDraft(current => ({ ...current, ...fields }));
  }

  async function perform(action) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await action();
      setDraft(null);
      setConfirm(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function change(method, id, body) {
    return perform(async () => {
      const saved = await request(id ? endpoint + '/' + id : endpoint, { method, body });
      setData(current => {
        const rules = current.rules.filter(item => item.id !== id);
        return { ...current, rules: saved ? [saved, ...rules] : rules };
      });
    });
  }

  function save(event) {
    event.preventDefault();
    const { id, sensorId, metric, operator, threshold, severity, enabled } = draft;
    const fields = { operator, threshold: Number(threshold), severity, enabled };
    if (id) return change('PATCH', id, fields);
    return change('POST', null, { sensorId, metric, ...fields });
  }

  return (
    <div className="space-y-3">
      {!draft && !confirm && (
        <div className="flex flex-wrap gap-2">
          {admin && data && <button type="button" className="btn-primary btn-sm" disabled={busy || !sensors.length}
            onClick={() => {
              setError('');
              setDraft({ sensorId: '', metric: '', operator: 'gt', threshold: '', severity: 'warning', enabled: true });
            }}>Add rule</button>}
          <button type="button" disabled={busy || (!data && !error)} className="btn-secondary btn-sm"
            onClick={() => perform(async () => {
              await refreshStations();
              setData(await request(endpoint));
            })}>Refresh rules</button>
        </div>
      )}
      {admin && draft && (
        <form onSubmit={save} className="rounded-lg border border-line bg-sage-mist p-4">
          <fieldset disabled={busy} className="grid min-w-0 gap-3 sm:grid-cols-2">
            <legend className="mb-3 text-sm font-semibold">{draft.id ? 'Edit rule' : 'New alert rule'}</legend>
            <div className="min-w-0 sm:col-span-2">
              <label className="label" htmlFor="rule-sensor">Station and sensor</label>
              <select id="rule-sensor" className="input" required disabled={Boolean(draft.id)}
                value={draft.sensorId} onChange={e => edit({ sensorId: e.target.value, metric: '', threshold: '' })}>
                <option value="">Select a sensor</option>
                {sensors.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="rule-metric">Metric</label>
              <select id="rule-metric" className="input" value={draft.metric} required disabled={!sensor || Boolean(draft.id)}
                onChange={e => edit({ metric: e.target.value, threshold: '' })}>
                <option value="">Select a metric</option>
                {Object.keys(options).map(key => <option key={key} value={key}>{METRICS[key].label}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="rule-condition">Condition</label>
              <select id="rule-condition" className="input" value={draft.operator} onChange={e => edit({ operator: e.target.value })}>
                {Object.entries(conditions).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="rule-value">Threshold {METRICS[draft.metric]?.unit}</label>
              <input id="rule-value" type="number" className="input" min={min} max={max} step="any" required
                disabled={!draft.metric} value={draft.threshold} onChange={e => edit({ threshold: e.target.value })} />
              {draft.metric && <p className="mt-1 text-xs text-ink-muted">Demo input range {min} to {max}</p>}
            </div>
            <div>
              <label className="label" htmlFor="rule-severity">Severity</label>
              <select id="rule-severity" className="input" value={draft.severity} onChange={e => edit({ severity: e.target.value })}>
                {Object.entries(levels).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={draft.enabled} onChange={e => edit({ enabled: e.target.checked })} /> Enabled
            </label>
            <div className="flex flex-wrap gap-2 sm:justify-end">
              <button className="btn-secondary btn-sm" type="button" onClick={() => { setDraft(null); setError(''); }}>Cancel</button>
              <button className="btn-primary btn-sm" type="submit" disabled={!sensor || !draft.metric}>Save rule</button>
            </div>
          </fieldset>
        </form>
      )}
      {error && <p className="field-error" role="alert">{error}</p>}
      {!data && !error && <p role="status" className="text-sm">Loading rules…</p>}
      {data && !data.rules.length && !draft && <p className="text-sm text-ink-muted">
        {sensors.length ? 'No shared rules yet.' : 'Add a sensor before configuring a rule.'}
      </p>}
      <ul className="divide-y divide-line">
        {data?.rules.map(rule => {
          const source = sensors.find(item => item.id === rule.sensorId);
          const metric = METRICS[rule.metric];
          return (
            <li className="py-3" key={rule.id}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold">{metric.label} {conditions[rule.operator].toLowerCase()} {rule.threshold} {metric.unit}</span>
                <StatusBadge tone={rule.severity}>{levels[rule.severity]}</StatusBadge>
                <span className="text-xs text-ink-muted">{rule.enabled ? 'Enabled' : 'Paused'}</span>
              </div>
              <p className="mt-1 break-words text-xs text-ink-muted">{source?.title || 'Sensor unavailable. Refresh rules.'}</p>
              {admin && !draft && !confirm && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className="btn-secondary btn-sm" disabled={busy || !source}
                    onClick={() => { setError(''); setDraft(rule); }}>Edit</button>
                  <button type="button" className="btn-secondary btn-sm" disabled={busy}
                    onClick={() => change('PATCH', rule.id, { enabled: !rule.enabled })}>{rule.enabled ? 'Pause' : 'Enable'}</button>
                  <button type="button" className="btn-ghost btn-sm text-critical" disabled={busy}
                    onClick={() => setConfirm(rule.id)}>Remove</button>
                </div>
              )}
              {admin && confirm === rule.id && (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  Remove this shared rule for all users?
                  <button type="button" className="btn-danger btn-sm" disabled={busy} onClick={() => change('DELETE', rule.id)}>Remove rule</button>
                  <button type="button" className="btn-secondary btn-sm" disabled={busy} onClick={() => setConfirm(null)}>Cancel</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
