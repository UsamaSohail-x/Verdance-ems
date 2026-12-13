import StationSensors from '../components/StationSensors';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarClock, Crosshair, Filter, MapPin, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import MapView, { MapLegend, stationCondition } from '../components/MapView';
import Dropdown from '../components/Dropdown';
import StatusBadge, { DemoTag } from '../components/StatusBadge';
import StationForm from '../components/StationForm';
import { ConfirmDialog } from '../components/Modal';
import { EmptyState } from '../components/Feedback';
import { ChartTooltip } from '../components/ChartCard';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { dailySeries, lastUpdate, latestReading } from '../data/environmentalData';
import { PARAMETER_GROUPS, STATUS_META } from '../data/monitoringStations';
import { METRICS } from '../utils/metrics';
import { fmtDate, fmtDateTime, fmtDay, fmtNum, timeAgo } from '../utils/format';
import { useDocumentTitle } from '../utils/hooks';

const PRIMARY = { air: 'aqi', water: 'wqi', climate: 'temp', noise: 'noise' };

function StationDetail({ station, onClose, onEdit, onDelete, onStatus, canManage }) {
  const { temp } = useApp();
  const r = latestReading(station);
  const updated = lastUpdate(station);
  const cond = stationCondition(station);
  const metric = PRIMARY[station.groups[0]];
  const history = dailySeries(station)
    .slice(-14)
    .map((d) => ({ label: fmtDay(d.ts), v: metric === 'temp' ? temp.convert(d[metric]) : d[metric] }));
  const readingKeys = Object.keys(METRICS).filter((k) => r?.[k] != null);

  return (
    <aside className="card overflow-hidden" aria-label={`${station.name} details`}>
      <div className="relative aspect-[16/7] bg-sage-light">
        <img src={station.image} alt={station.imageAlt} className="h-full w-full object-cover" loading="lazy" />
        <button type="button" onClick={onClose} className="icon-btn absolute right-2 top-2 bg-white/90 shadow" aria-label="Close station details">
          <X size={16} />
        </button>
        <span className="absolute bottom-2 left-2 rounded bg-black/45 px-1.5 py-0.5 text-[10.5px] text-white">Representative photo</span>
      </div>
      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11.5px] font-semibold uppercase tracking-wide text-ink-muted">{station.id}</span>
          <StatusBadge tone={STATUS_META[station.status].tone}>{STATUS_META[station.status].label}</StatusBadge>
        </div>
        <h2 className="mt-1 text-[18px] font-semibold">{station.name}</h2>
        <p className="text-[13px] text-ink-muted">{station.area} · {station.setting}</p>

        {station.note && <p className="mt-3 rounded-lg border border-moderate/30 bg-moderate/10 px-3 py-2 text-[12.5px] text-[#7a5212]">{station.note}</p>}

        <dl className="mt-4 grid grid-cols-2 gap-3 text-[12.5px]">
          <div>
            <dt className="text-ink-muted">Coordinates</dt>
            <dd className="num font-medium">{station.lat.toFixed(4)}, {station.lng.toFixed(4)}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Installed</dt>
            <dd className="font-medium">{fmtDate(station.installed)}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Last data update</dt>
            <dd className="font-medium">{updated ? `${fmtDateTime(updated)}` : 'No data received'}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Condition</dt>
            <dd className="flex items-center gap-1.5 font-medium"><span className="h-2 w-2 rounded-full" style={{ background: cond.color }} />{cond.label}</dd>
          </div>
        </dl>

        <p className="mb-2 mt-5 text-[11.5px] font-semibold uppercase tracking-wide text-ink-muted">Parameters monitored</p>
        <div className="flex flex-wrap gap-1.5">
          {!station.groups.length && <span className="text-xs text-ink-muted">No enabled sensors</span>}
          {station.groups.map((g) => (
            <span key={g} className="rounded-md bg-sage-light px-2 py-1 text-[12px] font-medium text-forest">{PARAMETER_GROUPS[g].label}</span>
          ))}
        </div>

        <StationSensors key={station.id} station={station} canManage={canManage} />

        <p className="mb-2 mt-5 text-[11.5px] font-semibold uppercase tracking-wide text-ink-muted">
          Latest readings {station.status === 'offline' && r ? `(last known, ${timeAgo(r.ts)})` : ''}
        </p>
        {readingKeys.length ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {readingKeys.map((k) => {
              const isT = ['temp', 'tempMax', 'tempMin', 'waterTemp'].includes(k);
              return (
                <div key={k} className="rounded-lg border border-line px-2.5 py-2">
                  <p className="truncate text-[11px] text-ink-muted">{METRICS[k].label}</p>
                  <p className="num text-[14px] font-semibold">
                    {isT ? temp.format(r[k]) : fmtNum(r[k], METRICS[k].decimals)}{' '}
                    <span className="text-[11px] font-normal text-ink-muted">{isT ? temp.unit : METRICS[k].unit}</span>
                  </p>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-[13px] text-ink-muted">No readings have been received from this station.</p>
        )}

        {metric && (
          <>
            <p className="mb-1 mt-5 text-[11.5px] font-semibold uppercase tracking-wide text-ink-muted">{METRICS[metric].long}, last 14 days</p>
            <div className="h-24">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={history} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                  <XAxis dataKey="label" hide />
                  <YAxis hide domain={['dataMin - 2', 'dataMax + 2']} />
                  <Tooltip content={<ChartTooltip units={{ v: metric === 'temp' ? temp.unit : METRICS[metric].unit }} />} />
                  <Area type="monotone" dataKey="v" name={METRICS[metric].label} stroke="#2F7D59" fill="#2F7D59" fillOpacity={0.12} strokeWidth={1.8} connectNulls />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </>
        )}

        {canManage && (
          <div className="mt-5 border-t border-line pt-4">
            <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-wide text-ink-muted">Administration</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-secondary btn-sm" onClick={onEdit}><Pencil size={14} /> Edit</button>
              <Dropdown
                value={station.status}
                onChange={onStatus}
                options={Object.entries(STATUS_META).map(([k, v]) => ({ value: k, label: `Set ${v.label.toLowerCase()}` }))}
                className="w-44"
                buttonClassName="!h-8"
                width="w-48"
              />
              <button type="button" className="btn-ghost btn-sm text-critical hover:!bg-critical/10 hover:!text-critical" onClick={onDelete}><Trash2 size={14} /> Remove</button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}

export default function Locations() {
  useDocumentTitle('Monitoring Locations');
  const { stationId } = useParams();
  const navigate = useNavigate();
  const { stations, saveStation, refreshStations, removeStation, notify } = useApp();
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [group, setGroup] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  async function runAction(action) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } catch (error) {
      notify(error.message, 'critical');
    } finally {
      setBusy(false);
    }
  }
  const canManage = user?.role === 'Environmental Administrator';

  const selected = stations.find((s) => s.id === stationId) ?? null;
  const select = (id) => navigate(id ? `/locations/${id}` : '/locations');

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return stations.filter(
      (s) =>
        (status === 'all' || s.status === status) &&
        (group === 'all' || s.groups.includes(group)) &&
        (!term || [s.name, s.id, s.area, s.setting].some((f) => f?.toLowerCase().includes(term))),
    );
  }, [stations, q, status, group]);

  const clear = () => {
    setQ('');
    setStatus('all');
    setGroup('all');
  };

  return (
    <div>
      <PageHeader
        title="Monitoring locations"
        description="Every station in the network with its status, parameters and most recent upload. Select a station on the map or in the list for full details."
        actions={
          <>
            <DemoTag />
            <button type="button" className="btn-secondary" disabled={busy}
              onClick={() => runAction(async () => {
                await refreshStations();
                notify('Station list refreshed.');
              })}>
              Refresh stations
            </button>
            {canManage && (
              <button
                type="button"
                disabled={busy}
                className="btn-primary"
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus size={16} /> Add station
              </button>
            )}
          </>
        }
      />

      <div className="card mb-4 flex flex-col gap-2 p-3 md:flex-row md:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Search stations</span>
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input className="input h-9 pl-9" placeholder="Search by name, ID or area" value={q} onChange={(e) => setQ(e.target.value)} type="search" />
        </label>
        <div className="grid grid-cols-2 gap-2 md:flex">
          <Dropdown value={status} onChange={setStatus} icon={Filter} className="md:w-44" options={[{ value: 'all', label: 'All statuses' }, ...Object.entries(STATUS_META).map(([k, v]) => ({ value: k, label: v.label }))]} />
          <Dropdown value={group} onChange={setGroup} icon={Crosshair} className="md:w-56" align="right" options={[{ value: 'all', label: 'All parameters' }, ...Object.entries(PARAMETER_GROUPS).map(([k, v]) => ({ value: k, label: v.label }))]} />
        </div>
      </div>

      <div className={`grid gap-4 ${selected ? 'xl:grid-cols-[1fr_400px]' : ''}`}>
        <div className="min-w-0 space-y-4">
          <div className="card p-3">
            <MapView stations={filtered} selectedId={selected?.id} onSelect={select} height={420} />
            <div className="px-1 pt-3">
              <MapLegend />
            </div>
          </div>

          <section className="card overflow-hidden">
            <header className="flex items-center justify-between border-b border-line px-4 py-3 sm:px-5">
              <h2 className="card-title">Station list</h2>
              <span className="text-[12.5px] text-ink-muted">{filtered.length} of {stations.length} stations</span>
            </header>
            {filtered.length === 0 ? (
              <EmptyState
                icon={MapPin}
                title={stations.length ? 'No stations match these filters' : 'No monitoring stations yet'}
                description={stations.length ? 'Try a different search term or clear the status and parameter filters.' : 'An administrator can add a simulated station.'}
                action={stations.length > 0 && <button type="button" className="btn-secondary" onClick={clear}>Clear filters</button>}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="table-base">
                  <caption className="sr-only">Monitoring stations</caption>
                  <thead>
                    <tr>
                      <th scope="col">Station ID</th>
                      <th scope="col">Location</th>
                      <th scope="col">Parameters</th>
                      <th scope="col">Status</th>
                      <th scope="col" className="text-right">Last update</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((s) => {
                      const up = lastUpdate(s);
                      return (
                        <tr key={s.id} onClick={() => select(s.id)} onKeyDown={(e) => e.key === 'Enter' && select(s.id)} tabIndex={0} className={`cursor-pointer ${selected?.id === s.id ? '!bg-sage-light/70' : ''}`} aria-selected={selected?.id === s.id}>
                          <td className="font-mono text-[12px] text-ink">{s.id}</td>
                          <td>
                            <span className="block font-medium text-ink">{s.name}</span>
                            <span className="block text-[11.5px] text-ink-muted">{s.area}</span>
                          </td>
                          <td>
                            <div className="flex gap-1">
                              {!s.groups.length && <span className="text-xs text-ink-muted">None enabled</span>}
                              {s.groups.map((g) => (
                                <span key={g} className="rounded bg-sage-light px-1.5 py-0.5 text-[11px] font-medium text-forest">{PARAMETER_GROUPS[g].short}</span>
                              ))}
                            </div>
                          </td>
                          <td><StatusBadge tone={STATUS_META[s.status].tone}>{STATUS_META[s.status].label}</StatusBadge></td>
                          <td className="text-right">
                            <span className="inline-flex items-center gap-1.5"><CalendarClock size={13} className="text-ink-muted" />{up ? timeAgo(up) : 'Never'}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {selected ? (
          <div className="min-w-0 xl:sticky xl:top-20 xl:self-start">
            <StationDetail
              station={selected}
              canManage={canManage && !busy}
              onClose={() => select(null)}
              onEdit={() => {
                setEditing(selected);
                setFormOpen(true);
              }}
              onDelete={() => setConfirm(true)}
              onStatus={(st) => runAction(async () => {
                await saveStation(selected.id, { status: st });
                notify(`${selected.name} set to ${STATUS_META[st].label.toLowerCase()}.`);
              })}
            />
          </div>
        ) : (
          stationId && (
            <div className="card">
              <EmptyState title="Station not found" description={`No station with ID ${stationId} exists. It may have been removed.`} action={<Link to="/locations" className="btn-secondary">Back to all stations</Link>} />
            </div>
          )
        )}
      </div>

      {formOpen && (
        <StationForm
          open={formOpen}
          initial={editing}
          existingIds={stations.map((s) => s.id)}
          onClose={() => setFormOpen(false)}
          onSave={async (id, fields) => {
            const st = await saveStation(id, fields, !editing);
            clear();
            notify(editing ? `Saved changes to ${st.name}.` : `${st.name} added to the network.`);
            select(st.id);
          }}
        />
      )}
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        danger
        title="Remove station?"
        confirmLabel="Remove station"
        message={`${selected?.name} (${selected?.id}) and all its sensors will be deleted for all users. This cannot be undone here.`}
        onConfirm={() => runAction(async () => {
          const name = selected.name;
          await removeStation(selected.id);
          select(null);
          notify(`${name} removed.`, 'info');
        })}
      />
    </div>
  );
}
