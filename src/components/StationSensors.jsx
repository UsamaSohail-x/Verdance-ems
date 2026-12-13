import { useCallback, useState } from 'react';
import { PARAMETER_GROUPS } from '../data/monitoringStations';
import { useApp } from '../context/AppContext';
import Modal from './Modal';
import StatusBadge from './StatusBadge';

export default function StationSensors({ station, canManage }) {
  const { changeSensor } = useApp();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const sensors = station.sensors;
  const available = Object.keys(PARAMETER_GROUPS).filter(group => !sensors.some(s => s.group === group));

  const reset = useCallback(() => {
    setDraft(null);
    setRemoving(null);
    setError('');
  }, []);
  const close = useCallback(() => {
    if (busy) return;
    reset();
    setOpen(false);
  }, [busy, reset]);

  async function apply(method, sensor, body) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await changeSensor(station.id, method, sensor?.id, body);
      reset();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function save(event) {
    event.preventDefault();
    const label = draft.label.trim();
    if (label.length < 2) return setError('Enter a label of at least two characters.');
    if (draft.id) return apply('PATCH', draft, { label, enabled: draft.enabled });
    return apply('POST', null, { stationId: station.id, group: draft.group, label, enabled: draft.enabled });
  }

  return (
    <>
      <button type="button" className="btn-secondary btn-sm mt-3" onClick={() => setOpen(true)}>
        {canManage ? 'Manage sensors' : 'View sensors'} ({sensors.length})
      </button>
      <Modal open={open} onClose={close} title="Station sensors"
        description={station.name + ' · ' + station.id + ' · Simulated equipment'}
        footer={<button type="button" disabled={busy} className="btn-secondary" onClick={close}>Close</button>}>
        <p className="mb-3 text-[13px] text-ink-muted">Only enabled sensors contribute to the current charts and reports.</p>
        {!sensors.length && <p className="text-sm text-ink-muted">No sensors configured.</p>}
        <ul className="divide-y divide-line">
          {sensors.map(sensor => (
            <li key={sensor.id} className="py-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold">{sensor.label}</p>
                  {sensor.label !== PARAMETER_GROUPS[sensor.group].label && (
                    <p className="text-xs text-ink-muted">{PARAMETER_GROUPS[sensor.group].label}</p>
                  )}
                </div>
                <StatusBadge tone={sensor.enabled ? 'good' : 'moderate'}>{sensor.enabled ? 'Enabled' : 'Paused'}</StatusBadge>
              </div>
              {canManage && !draft && !removing && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" disabled={busy} className="btn-secondary btn-sm" onClick={() => setDraft(sensor)}>Edit</button>
                  <button type="button" disabled={busy} className="btn-secondary btn-sm"
                    onClick={() => apply('PATCH', sensor, { enabled: !sensor.enabled })}>{sensor.enabled ? 'Pause' : 'Enable'}</button>
                  <button type="button" disabled={busy} className="btn-ghost btn-sm text-critical" onClick={() => setRemoving(sensor)}>Remove</button>
                </div>
              )}
            </li>
          ))}
        </ul>
        {canManage && !draft && !removing && (available.length ? (
          <button type="button" disabled={busy} className="btn-primary mt-3"
            onClick={() => setDraft({ group: available[0], label: '', enabled: true })}>Add sensor</button>
        ) : <p className="mt-2 text-xs text-ink-muted">All four sensor types are configured.</p>)}
        {canManage && draft && (
          <form className="mt-3 space-y-3 rounded-lg bg-sage-mist p-4" onSubmit={save}>
            <h3 className="font-semibold">{draft.id ? 'Edit sensor' : 'Add sensor'}</h3>
            {!draft.id && (
              <div>
                <label className="label" htmlFor="sensor-group">Sensor type</label>
                <select id="sensor-group" className="input" value={draft.group}
                  onChange={e => setDraft({ ...draft, group: e.target.value })}>
                  {available.map(group => <option key={group} value={group}>{PARAMETER_GROUPS[group].label}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className="label" htmlFor="sensor-label">Sensor label</label>
              <input id="sensor-label" className="input" value={draft.label} maxLength={60} required
                onChange={e => setDraft({ ...draft, label: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={draft.enabled} onChange={e => setDraft({ ...draft, enabled: e.target.checked })} />
              Enabled
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="btn-primary btn-sm" disabled={busy}>Save sensor</button>
              <button type="button" className="btn-secondary btn-sm" disabled={busy} onClick={reset}>Cancel</button>
            </div>
          </form>
        )}
        {canManage && removing && (
          <div className="mt-3 rounded-lg border border-line p-3">
            <p className="mb-3 break-words text-sm">Remove {removing.label} from this station for all users?</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-danger btn-sm" disabled={busy}
                onClick={() => apply('DELETE', removing)}>Remove sensor</button>
              <button type="button" className="btn-secondary btn-sm" disabled={busy} onClick={reset}>Cancel</button>
            </div>
          </div>
        )}
        {error && <p className="field-error mt-3" role="alert">{error}</p>}
      </Modal>
    </>
  );
}
