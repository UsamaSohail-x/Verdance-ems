import { useState } from 'react';
import Modal from './Modal';
import { PARAMETER_GROUPS, STATUS_META } from '../data/monitoringStations';

const EMPTY = { id: '', name: '', area: '', lat: '', lng: '', setting: '', groups: ['air'], status: 'active' };

export default function StationForm({ open, onClose, onSave, initial, existingIds }) {
  const editing = Boolean(initial);
  const [form, setForm] = useState(() =>
    initial ? { ...initial, lat: String(initial.lat), lng: String(initial.lng) } : { ...EMPTY, id: nextId(existingIds) },
  );
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const toggleGroup = (g) => set('groups', form.groups.includes(g) ? form.groups.filter((x) => x !== g) : [...form.groups, g]);

  const validate = () => {
    const e = {};
    if (!/^[A-Z]{2}-[A-Z]{2}-\d{3}$/.test(form.id)) e.id = 'Use the format VD-AQ-110.';
    else if (!editing && existingIds.includes(form.id)) e.id = 'This station ID is already in use.';
    if (form.name.trim().length < 3) e.name = 'Enter a name of at least 3 characters.';
    if (!form.area.trim()) e.area = 'Enter the area or district.';
    const lat = Number(form.lat);
    const lng = Number(form.lng);
    if (form.lat.trim() === '' || Number.isNaN(lat) || lat < -90 || lat > 90) e.lat = 'Latitude must be between −90 and 90.';
    if (form.lng.trim() === '' || Number.isNaN(lng) || lng < -180 || lng > 180) e.lng = 'Longitude must be between −180 and 180.';
    if (!editing && !form.groups.length) e.groups = 'Select at least one parameter group.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (saving || !validate()) return;
    setSaving(true);
    try {
      await onSave(form.id, {
        name: form.name.trim(),
        area: form.area.trim(),
        setting: form.setting.trim() || 'Not specified',
        lat: Number(form.lat),
        lng: Number(form.lng),
        ...(!editing && { groups: form.groups }),
        status: form.status,
      });
      onClose();
    } catch (error) {
      setErrors({ submit: error.message });
      setSaving(false);
    }
  };

  const field = (k, label, props = {}) => (
    <div>
      <label htmlFor={`sf-${k}`} className="label">{label}</label>
      <input id={`sf-${k}`} className={`input ${errors[k] ? 'input-error' : ''}`} value={form[k]} onChange={(e) => set(k, e.target.value)} aria-invalid={Boolean(errors[k])} aria-describedby={errors[k] ? `sf-${k}-err` : undefined} {...props} />
      {errors[k] && <p id={`sf-${k}-err`} className="field-error">{errors[k]}</p>}
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={saving ? () => {} : onClose}
      title={editing ? `Edit ${initial.name}` : 'Add monitoring station'}
      description="Station changes are shared with all users. These sites and readings are simulated."
      size="lg"
      footer={
        <>
          <button type="button" className="btn-secondary" disabled={saving} onClick={onClose}>Cancel</button>
          <button type="submit" form="station-form" disabled={saving} className="btn-primary">{saving ? 'Saving…' : editing ? 'Save changes' : 'Add station'}</button>
        </>
      }
    >
      <form id="station-form" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        {field('id', 'Station ID', { disabled: editing, placeholder: 'VD-AQ-110' })}
        {field('name', 'Station name', { maxLength: 100, placeholder: 'e.g. Castlefield Basin' })}
        {field('area', 'Area or district', { maxLength: 100, placeholder: 'e.g. Castlefield' })}
        {field('setting', 'Site description', { maxLength: 180, placeholder: 'e.g. Roadside, 2 m inlet height' })}
        {field('lat', 'Latitude', { inputMode: 'decimal', placeholder: '53.4794' })}
        {field('lng', 'Longitude', { inputMode: 'decimal', placeholder: '-2.2453' })}
        {editing ? (
          <p className="text-sm text-ink-muted sm:col-span-2">Use Manage sensors in the station details to change monitored parameters.</p>
        ) : (
          <fieldset className="sm:col-span-2">
            <legend className="label">Initial simulated sensors</legend>
            <div className="flex flex-wrap gap-2">
              {Object.entries(PARAMETER_GROUPS).map(([k, g]) => (
                <label key={k} className={`chip cursor-pointer ${form.groups.includes(k) ? 'chip-active' : ''}`}>
                  <input type="checkbox" className="sr-only" checked={form.groups.includes(k)} onChange={() => toggleGroup(k)} />
                  {g.label}
                </label>
              ))}
            </div>
            {errors.groups && <p className="field-error">{errors.groups}</p>}
          </fieldset>
        )}
        <fieldset className="sm:col-span-2">
          <legend className="label">Operational status</legend>
          <div className="flex flex-wrap gap-2">
            {Object.entries(STATUS_META).map(([k, s]) => (
              <label key={k} className={`chip cursor-pointer ${form.status === k ? 'chip-active' : ''}`}>
                <input type="radio" name="status" className="sr-only" checked={form.status === k} onChange={() => set('status', k)} />
                {s.label}
              </label>
            ))}
          </div>
        </fieldset>
        {errors.submit && <p role="alert" className="field-error sm:col-span-2">{errors.submit}</p>}
      </form>
    </Modal>
  );
}

function nextId(ids) {
  for (let n = 110; n <= 999; n++) {
    const id = 'VD-AQ-' + n;
    if (!ids.includes(id)) return id;
  }
  return '';
}
